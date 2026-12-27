"use server";

import { requireHubAdmin } from "@/lib/hub/auth";
import { addContactNote, ghl, ghlConfig, ghlContactUrl, sendSmsFrom, upsertContact } from "@/lib/hub/ghl";
import { textLines, telnyxSms, type TextLine } from "@/lib/hub/text-lines";
import { myDialer, myDialerConfigured } from "@/lib/hub/my-dialer";
import { loadListingExtras } from "@/lib/search/listing-extras";
import { fillAgentText } from "@/lib/search/agent-text";
import { getSessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { buyersPipeline, refreshGhlBuyers, setMirrorCard, type RawOpp } from "@/lib/hub/ghl-buyers";
import { pickAgentStage } from "@/lib/search/agent-stage";
import { revalidateBoards } from "@/lib/hub/revalidate-boards";

export type AgentLeadInput = {
  name: string;
  phone: string | null;
  email: string | null;
  office: string | null;
  /** The listing they were reached about. */
  listing: { address: string; mlsNumber: string };
  /** What happened, for the note on their contact; null adds no note (e.g. just queued in the dialer). */
  how: "Called" | "Texted" | "Emailed" | null;
};

type Result = { ok: true; created: boolean } | { error: string };
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * A listing agent reached from Deal Search becomes an Agent Outreach lead: the GHL contact (matched by
 * phone/email, else created) gets a card on the Agent Outreach board unless they already have one there,
 * and a note saying which listing it was about.
 */
export async function addAgentLead(a: AgentLeadInput): Promise<{ ok: true; created: boolean } | { error: string }> {
  await requireHubAdmin();
  const r = await ensureAgentLead(a);
  return "error" in r ? r : { ok: true, created: r.created };
}

/** Numbers to text from: the GHL sub-account's, then Telnyx (greyed out until Highlander has the Telnyx key). */
export async function agentTextLines(): Promise<TextLine[]> {
  const { userId } = await requireHubAdmin();
  let fallback: string | null = null;
  if (myDialerConfigured()) {
    const me = await myDialer<{ fromNumber: string | null }>(userId, "/api/users/me").catch(() => null);
    fallback = me && !("error" in me) ? me.fromNumber : null;
  }
  return textLines(fallback);
}

/** Sends one text from the chosen number. GHL: in the contact's conversation (Inbox). Telnyx: straight out, noted on the contact. */
async function sendFrom(contactId: string, to: string, message: string, line: Pick<TextLine, "via" | "number">) {
  if (line.via === "telnyx") {
    await telnyxSms(line.number, to, message);
    await addContactNote(contactId, `Texted from Telnyx ${line.number}:\n${message}`).catch(() => null);
  } else {
    await sendSmsFrom(contactId, message, line.number || null);
  }
}

/** Texts the agent from the chosen number, making them an Agent Outreach lead first. */
export async function textAgent(a: Omit<AgentLeadInput, "how">, message: string, line: Pick<TextLine, "via" | "number">): Promise<Result> {
  await requireHubAdmin();
  if (!message.trim()) return { error: "Write a message first." };
  if (!a.phone) return { error: "No phone number for this agent." };
  const r = await ensureAgentLead({ ...a, how: "Texted" });
  if ("error" in r) return r;
  try {
    await sendFrom(r.contactId, a.phone, message.trim(), line);
    return { ok: true, created: r.created };
  } catch (e) {
    return { error: msg(e) };
  }
}

type BulkListing = { id: string; address: string; mlsNumber: string };

/** Each selected listing's listing agent (with a phone), four listings at a time. */
async function agentsOf(listings: BulkListing[]) {
  const out: { listing: BulkListing; agent: { name: string; phone: string; email: string | null; office: string | null } }[] = [];
  for (let i = 0; i < listings.length; i += 4) {
    const batch = await Promise.all(listings.slice(i, i + 4).map(async (l) => ({ l, x: await loadListingExtras(l.id).catch(() => null) })));
    for (const { l, x } of batch) {
      const a = x?.agents.find((g) => g.phone);
      if (a?.phone) out.push({ listing: l, agent: { name: a.name, phone: a.phone, email: a.email, office: a.office } });
    }
  }
  return out;
}

/**
 * Selected Deal Search listings → their listing agents as Agent Outreach leads, ready for Highlander's Single
 * Line Dialer (the Agent Outreach board's). Returns the GHL contact ids to dial, in listing order.
 */
export async function queueAgentsForDialer(listings: BulkListing[]): Promise<{ contactIds: string[]; byListing: { listingId: string; contactId: string }[]; skipped: number; contactBase: string | null } | { error: string }> {
  await requireHubAdmin();
  if (!ghlConfig()) return { error: "GHL isn't connected." };
  const found = await agentsOf(listings.slice(0, 50));
  const ids: string[] = [];
  const byListing: { listingId: string; contactId: string }[] = [];
  for (const { listing, agent } of found) {
    const r = await ensureAgentLead({ ...agent, listing, how: null });
    if ("error" in r) continue;
    byListing.push({ listingId: listing.id, contactId: r.contactId });
    if (!ids.includes(r.contactId)) ids.push(r.contactId);
  }
  return { contactIds: ids, byListing, skipped: listings.length - found.length, contactBase: ghlContactUrl("") };
}

/** Texts each selected listing's agent the template (their name and address filled in) from the chosen number. */
export async function bulkTextAgents(listings: BulkListing[], template: string, line: Pick<TextLine, "via" | "number">): Promise<{ sent: number; failed: string[]; skipped: number }> {
  await requireHubAdmin();
  const me = await senderFirstName();
  const found = await agentsOf(listings.slice(0, 50));
  let sent = 0;
  const failed: string[] = [];
  const texted = new Set<string>();
  for (const { listing, agent } of found) {
    if (texted.has(agent.phone)) continue;
    texted.add(agent.phone);
    const r = await ensureAgentLead({ ...agent, listing, how: "Texted" });
    if ("error" in r) {
      failed.push(`${agent.name}: ${r.error}`);
      continue;
    }
    try {
      await sendFrom(r.contactId, agent.phone, fillAgentText(template, agent.name, listing.address, me), line);
      sent++;
    } catch (e) {
      failed.push(`${agent.name}: ${msg(e)}`);
    }
  }
  return { sent, failed, skipped: listings.length - found.length };
}

/** The signed-in admin's first name, for "it's ___ with eXp". */
export async function senderFirstName(): Promise<string> {
  const s = await getSessionUser();
  if (!s) return "Steven";
  const u = await prisma.adminUser.findUnique({ where: { id: s.userId }, select: { name: true } }).catch(() => null);
  return u?.name.trim().split(/\s+/)[0] || "Steven";
}

async function ensureAgentLead(a: AgentLeadInput): Promise<{ contactId: string; created: boolean } | { error: string }> {
  const cfg = ghlConfig();
  if (!cfg) return { error: "GHL isn't connected." };
  if (!a.name.trim() || (!a.phone && !a.email)) return { error: "Agent needs a name and a phone or email." };
  try {
    const p = await buyersPipeline("agents");
    if (!p) return { error: "No Agent Outreach pipeline in GHL." };
    const contactId = await upsertContact({ name: a.name, phone: a.phone, email: a.email, company: a.office, tags: ["listing agent"], source: "Deal Search" });

    const qs = new URLSearchParams({ location_id: cfg.locationId, pipeline_id: p.id, contact_id: contactId, limit: "20" });
    const { opportunities } = await ghl<{ opportunities: RawOpp[] }>(`/opportunities/search?${qs}`);
    let created = false;
    if (!opportunities.length) {
      const stageId = pickAgentStage(p.stages)?.id;
      if (!stageId) return { error: "The Agent Outreach pipeline has no stages." };
      const res = await ghl<{ opportunity: { id: string } }>("/opportunities/", {
        method: "POST",
        body: { locationId: cfg.locationId, pipelineId: p.id, pipelineStageId: stageId, contactId, name: a.name, status: "open", source: "Deal Search" },
      });
      await setMirrorCard(contactId, { id: res.opportunity.id, stageId }, "agents");
      created = true;
    }
    if (a.how) await addContactNote(contactId, `${a.how} from Deal Search about ${a.listing.address} (MLS #${a.listing.mlsNumber}).`).catch(() => null);
    if (created) {
      await refreshGhlBuyers([contactId], "agents").catch(() => null);
      revalidateBoards();
    }
    return { contactId, created };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}
