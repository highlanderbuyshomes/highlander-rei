"use server";

import { requireHubAdmin } from "@/lib/hub/auth";
import { addContactNote, ghlConfig, ghlContactUrl, sendSmsFrom, upsertContact } from "@/lib/hub/ghl";
import { textLines, telnyxSms, type TextLine } from "@/lib/hub/text-lines";
import { myDialer, myDialerConfigured } from "@/lib/hub/my-dialer";
import { loadListingExtras } from "@/lib/search/listing-extras";
import { fillAgentText } from "@/lib/search/agent-text";
import { getSessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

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

type Result = { ok: true } | { error: string };
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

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

/** Texts the agent from the chosen number (their GHL contact gets a note; no Agent Outreach card). */
export async function textAgent(a: Omit<AgentLeadInput, "how">, message: string, line: Pick<TextLine, "via" | "number">): Promise<Result> {
  await requireHubAdmin();
  if (!message.trim()) return { error: "Write a message first." };
  if (!a.phone) return { error: "No phone number for this agent." };
  const r = await noteAgent({ ...a, how: "Texted" });
  if ("error" in r) return r;
  try {
    await sendFrom(r.contactId, a.phone, message.trim(), line);
    return { ok: true };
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

/** One Deal Search agent ready to dial: their GHL contact (no card, no note) and the listing. */
export type DealDial = { listingId: string; contactId: string; name: string; phone: string; office: string | null };

/** Makes (or finds) the agent's GHL contact so GHL can dial and text them. Nothing goes on Agent Outreach. */
async function agentContact(agent: { name: string; phone: string | null; email: string | null; office: string | null }) {
  return upsertContact({ name: agent.name, phone: agent.phone, email: agent.email, company: agent.office, tags: ["listing agent"], source: "Deal Search" });
}

/**
 * Listings → their listing agents for Highlander's Single Line Dialer. Each agent gets a GHL contact only;
 * they land on Agent Outreach when the call is logged as New Lead or Contacted.
 * `agent`: a specific agent (e.g. the co-listing agent); otherwise the listing's first agent with a phone.
 */
export async function prepareAgentDial(items: { listing: BulkListing; agent?: { name: string; phone: string; email: string | null; office: string | null } }[]): Promise<{ dials: DealDial[]; skipped: number; contactBase: string | null } | { error: string }> {
  await requireHubAdmin();
  if (!ghlConfig()) return { error: "GHL isn't connected." };
  const given = items.filter((x) => x.agent).map((x) => ({ listing: x.listing, agent: x.agent! }));
  const looked = await agentsOf(items.filter((x) => !x.agent).map((x) => x.listing).slice(0, 50));
  const dials: DealDial[] = [];
  for (const { listing, agent } of [...given, ...looked]) {
    try {
      const contactId = await agentContact(agent);
      dials.push({ listingId: listing.id, contactId, name: agent.name, phone: agent.phone, office: agent.office });
    } catch {
      /* skipped: counted below */
    }
  }
  return { dials, skipped: items.length - dials.length, contactBase: ghlContactUrl("") };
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
    const r = await noteAgent({ ...agent, listing, how: "Texted" });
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

/** The agent's GHL contact (made if new) with a note on what happened. Never puts them on Agent Outreach. */
async function noteAgent(a: AgentLeadInput): Promise<{ contactId: string } | { error: string }> {
  if (!ghlConfig()) return { error: "GHL isn't connected." };
  if (!a.name.trim() || (!a.phone && !a.email)) return { error: "Agent needs a name and a phone or email." };
  try {
    const contactId = await agentContact(a);
    if (a.how) await addContactNote(contactId, `${a.how} from Deal Search about ${a.listing.address} (MLS #${a.listing.mlsNumber}).`).catch(() => null);
    return { contactId };
  } catch (e) {
    return { error: msg(e) };
  }
}
