// Copied from the THC admin's src/lib/ghl-pipeline.ts. Each board (lib/hub/boards.ts) reads its own GHL pipeline.
import { kvGet, sql } from "./db";
import { swr } from "./swr";
import { ARIZONA_CITIES } from "./arizona-places";
import { ghl, ghlConfig, ghlContactUrl, type GhlContact } from "./ghl";
import type { DirectoryBuyer } from "./buyer-directory";
import { boardOpps, buyersPipeline, loadBuyerRecords, pipelineNames, type OppStatus, type RawOpp } from "./ghl-buyers";
import { missingPipelineMessage, type BoardKey } from "./boards";

export type { OppStatus };
export const OPP_STATUSES: OppStatus[] = ["open", "won", "lost", "abandoned"];

/** What the directory knows about where and what a buyer buys, for the board's filters. */
export type BuyBox = Pick<DirectoryBuyer, "states" | "counties" | "cities" | "vip" | "funding" | "closeTime" | "minBeds" | "minBaths" | "minSqft" | "maxSqft" | "minYear">;

export type Stage = { id: string; name: string };
export type Opp = {
  id: string;
  name: string;
  stageId: string;
  status: OppStatus;
  value: number | null;
  contactId: string;
  contactName: string;
  /** GHL user who owns the contact (falls back to the card's owner). */
  assignedTo: string | null;
  company: string | null;
  phone: string | null;
  email: string | null;
  tags: string[];
  source: string | null;
  createdAt: number;
  /** When it landed in its current stage. */
  stageAt: number;
  /** Latest movement of any kind: a text either way, or a change to the card. */
  activityAt: number;
  /** Latest text either way, when they've ever replied. */
  lastText: { body: string; at: number; out: boolean } | null;
  /** They texted and nobody has opened it or answered. */
  needsReply: boolean;
  /** Their latest message in GHL is unanswered: a text/email, or a call we haven't returned. */
  waiting: { text: boolean; call: boolean };
  /** When we last messaged them (any channel GHL logs); null = never contacted. */
  lastOut: number | null;
  /** Matched from the directory by phone or email; null when they aren't in it. */
  box: BuyBox | null;
  url: string;
};
/** `cities`: lowercase city names we know, so an area tag ("mesa") can be told from any other tag. */
export type Pipeline = { id: string; name: string; stages: Stage[]; opps: Opp[]; cities: string[] };

/** Every city name a buying area could be: Arizona's, the directory's, and ones typed on a card. */
export async function knownCities(directory: DirectoryBuyer[]) {
  const typed = (await kvGet<string[]>("buyer_area_names").catch(() => null)) ?? [];
  return [...new Set([...ARIZONA_CITIES.map((c) => c.name), ...directory.flatMap((b) => b.cities), ...typed].map((x) => x.trim().toLowerCase()).filter(Boolean))].sort();
}
export type PipelineResult = { pipeline: Pipeline | null; error: string | null; connected: boolean };

/** The "VIP Buyers" stage of the Buyers pipeline, if it has one: VIP is a pipeline stage, not a filter. */
export async function vipStageId(board: BoardKey = "buyers"): Promise<string | null> {
  const p = await buyersPipeline(board);
  return p?.stages.find((s) => /vip/i.test(s.name))?.id ?? null;
}

/** The board's pipeline (Buyers unless `board` says otherwise), with every card ready to draw. */
export async function loadPipeline(board: BoardKey = "buyers"): Promise<PipelineResult> {
  const cfg = ghlConfig();
  // No GHL token: the screen shows its "Connect GHL in Settings" empty state.
  if (!cfg) return { pipeline: null, error: null, connected: false };
  try {
    // Last fetch from memory (refreshed in the background), mirrored into List View's records when fetched.
    const { pipeline: p, raw } = await boardOpps(board);
    if (!p) return { pipeline: null, error: missingPipelineMessage(board, await pipelineNames()), connected: true };
    const stages = [...p.stages].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)).map((s) => ({ id: s.id, name: s.name }));
    const [inbox, records, outs, waits] = await Promise.all([
      inboxState(raw.map((o) => o.contactId)),
      loadBuyerRecords(board).catch(() => ({ buyers: [] as DirectoryBuyer[] })),
      lastOutbound(raw.map((o) => o.contactId)),
      unanswered(raw.map((o) => o.contactId)),
    ]);
    const byContact = new Map(records.buyers.filter((b) => b.contactId).map((b) => [b.contactId!, b]));
    const time = (v?: string) => (v ? new Date(v).getTime() || 0 : 0);
    const opps = raw.map((o): Opp => {
      const c = o.contact ?? ({} as GhlContact);
      const contactName = c.name || [c.firstName, c.lastName].filter(Boolean).join(" ") || o.name || "Unknown";
      const box = inbox.get(o.contactId);
      const createdAt = time(o.createdAt);
      const d = byContact.get(o.contactId);
      return {
        id: o.id,
        name: o.name || contactName,
        stageId: o.pipelineStageId,
        status: o.status,
        value: o.monetaryValue || null,
        contactId: o.contactId,
        contactName,
        assignedTo: c.assignedTo || o.assignedTo || null,
        company: c.companyName || null,
        phone: c.phone || null,
        email: c.email || null,
        tags: c.tags ?? [],
        source: o.source || null,
        createdAt,
        stageAt: time(o.lastStageChangeAt) || createdAt,
        activityAt: Math.max(time(o.updatedAt), time(o.lastStageChangeAt), createdAt, box?.lastText?.at ?? 0),
        lastText: box?.lastText ?? null,
        needsReply: (box?.needsReply ?? false) || !!waits.get(o.contactId),
        waiting: { text: (box?.needsReply ?? false) || waits.get(o.contactId) === "text", call: waits.get(o.contactId) === "call" },
        lastOut: outs.get(o.contactId) ?? null,
        box: d
          ? { states: d.states, counties: d.counties, cities: d.cities, vip: d.vip, funding: d.funding, closeTime: d.closeTime, minBeds: d.minBeds, minBaths: d.minBaths, minSqft: d.minSqft, maxSqft: d.maxSqft, minYear: d.minYear }
          : null,
        url: ghlContactUrl(o.contactId),
      };
    });
    return { pipeline: { id: p.id, name: p.name, stages, opps, cities: await knownCities(records.buyers) }, error: null, connected: true };
  } catch (e) {
    return { pipeline: null, error: e instanceof Error ? e.message : String(e), connected: true };
  }
}

export type ConvRow = { contactId: string; lastMessageDate?: number | null; lastMessageDirection?: string | null; lastMessageType?: string | null; lastManualMessageDate?: number | null; lastOutboundMessageDate?: number | null };

/** Every GHL conversation's latest-message facts, newest first; cached 2 minutes (the board refreshes every 60s). */
export async function conversations(): Promise<ConvRow[]> {
  // Fresh for 2 minutes; up to 15 minutes old it's served at once and refreshed in the background.
  return (await swr("conversations", 120_000, 15 * 60_000, fetchConversations, { persistMs: 6 * 3600_000 })).value;
}

async function fetchConversations(): Promise<ConvRow[]> {
  const cfg = ghlConfig()!;
  const rows: ConvRow[] = [];
  let cursor: number | null = null;
  for (let page = 0; page < 30; page++) {
    const qs = new URLSearchParams({ locationId: cfg.locationId, limit: "100", sort: "desc", sortBy: "last_message_date" });
    if (cursor) qs.set("startAfterDate", String(cursor));
    const batch = (await ghl<{ conversations?: ConvRow[] }>(`/conversations/search?${qs}`)).conversations ?? [];
    rows.push(...batch);
    if (batch.length < 100) break;
    cursor = batch[batch.length - 1].lastMessageDate ?? null;
    if (!cursor) break;
  }
  return rows;
}

/**
 * When we last reached out to each contact: the newest outgoing text we've stored, or GHL's own
 * conversation facts (its latest message when that one was ours, or its last manual/outbound date).
 */
async function lastOutbound(contactIds: string[]) {
  const out = new Map<string, number>();
  const ids = [...new Set(contactIds)];
  if (!ids.length) return out;
  const bump = (id: string, t: number | null | undefined) => {
    const n = Number(t ?? 0);
    if (n > (out.get(id) ?? 0)) out.set(id, n);
  };
  const want = new Set(ids);
  const [rows, convs] = await Promise.all([
    sql`SELECT buyer_id, max(at) AS at FROM hub_buyer_replies WHERE outgoing AND buyer_id = ANY(${ids.map((c) => `ghl:${c}`)}) GROUP BY buyer_id`.catch(() => []),
    conversations().catch(() => [] as ConvRow[]),
  ]);
  for (const r of rows) bump(String(r.buyer_id).slice(4), Number(r.at));
  for (const c of convs) {
    if (!want.has(c.contactId)) continue;
    if (c.lastMessageDirection === "outbound") bump(c.contactId, c.lastMessageDate);
    bump(c.contactId, c.lastManualMessageDate);
    bump(c.contactId, c.lastOutboundMessageDate);
  }
  return out;
}

/** Contacts whose latest GHL message came from them: a call (missed or not returned) or anything else (a text, email, DM). */
async function unanswered(contactIds: string[]) {
  const out = new Map<string, "call" | "text">();
  const want = new Set(contactIds);
  // Cleared on the card (or read / replied to here) since their last message: no red ! until they reach out again.
  const ids = [...want].map((c) => `ghl:${c}`);
  const marks = ids.length ? await sql`SELECT buyer_id, read_at FROM hub_buyer_marks WHERE buyer_id = ANY(${ids}) AND read_at IS NOT NULL`.catch(() => []) : [];
  const readAt = new Map(marks.map((m) => [String(m.buyer_id).slice(4), Number(m.read_at)]));
  for (const c of await conversations().catch(() => [] as ConvRow[])) {
    if (!want.has(c.contactId) || c.lastMessageDirection !== "inbound") continue;
    if ((readAt.get(c.contactId) ?? 0) >= (c.lastMessageDate ?? 0)) continue;
    out.set(c.contactId, /CALL|PHONE|VOICEMAIL/i.test(c.lastMessageType ?? "") ? "call" : "text");
  }
  return out;
}

/** What the inbox knows about these contacts: their latest text and whether it's waiting on us. */
async function inboxState(contactIds: string[]) {
  const out = new Map<string, { lastText: { body: string; at: number; out: boolean }; needsReply: boolean }>();
  const ids = [...new Set(contactIds)].map((c) => `ghl:${c}`);
  if (!ids.length) return out;
  const rows = await sql`
    SELECT DISTINCT ON (r.buyer_id) r.buyer_id, r.body, r.at, r.outgoing, b.last_in, m.read_at, m.handled
    FROM hub_buyer_replies r JOIN hub_buyers b ON b.id = r.buyer_id LEFT JOIN hub_buyer_marks m ON m.buyer_id = r.buyer_id
    WHERE r.buyer_id = ANY(${ids})
    ORDER BY r.buyer_id, r.at DESC`.catch(() => []);
  for (const r of rows) {
    const read = r.handled ? Infinity : Number(r.read_at ?? 0);
    out.set(String(r.buyer_id).slice(4), {
      lastText: { body: r.body || "Picture", at: Number(r.at), out: r.outgoing },
      // Their text is the latest word and nobody has opened it.
      needsReply: !r.outgoing && Number(r.last_in ?? 0) > read,
    });
  }
  return out;
}

/** Card owner, kept in step with the contact owner so GHL's own board shows the same person. */
export async function setOppOwner(id: string, userId: string | null) {
  await ghl(`/opportunities/${id}`, { method: "PUT", body: { assignedTo: userId } });
}

export async function moveOpp(id: string, stageId: string) {
  await ghl(`/opportunities/${id}`, { method: "PUT", body: { pipelineStageId: stageId } });
}

/** Rename a card. Sellers' cards are named for the property, so this is how the address is edited. */
export async function setOppName(id: string, name: string) {
  await ghl(`/opportunities/${id}`, { method: "PUT", body: { name } });
}

export async function setOppStatus(id: string, status: OppStatus) {
  await ghl(`/opportunities/${id}/status`, { method: "PUT", body: { status } });
}

export async function setOppValue(id: string, value: number | null) {
  await ghl(`/opportunities/${id}`, { method: "PUT", body: { monetaryValue: value ?? 0 } });
}

/** Put a contact in the Buyers pipeline at `stageId`: moves their open card if they have one, else creates it. */
export async function placeContact(contactId: string, name: string, stageId: string, board: BoardKey = "buyers") {
  const cfg = ghlConfig()!;
  const p = await buyersPipeline(board);
  if (!p) throw new Error(missingPipelineMessage(board, await pipelineNames()));
  const qs = new URLSearchParams({ location_id: cfg.locationId, pipeline_id: p.id, contact_id: contactId, limit: "20" });
  const { opportunities } = await ghl<{ opportunities: RawOpp[] }>(`/opportunities/search?${qs}`);
  const existing = opportunities.find((o) => o.status === "open") ?? opportunities[0];
  if (existing) {
    await ghl(`/opportunities/${existing.id}`, { method: "PUT", body: { pipelineStageId: stageId, status: "open" } });
    return existing.id;
  }
  const res = await ghl<{ opportunity: { id: string } }>("/opportunities/", {
    method: "POST",
    body: { locationId: cfg.locationId, pipelineId: p.id, pipelineStageId: stageId, contactId, name, status: "open" },
  });
  return res.opportunity.id;
}

/**
 * Move a contact to another board's pipeline at `stageId`. Their card on `from` is moved across (the same
 * GHL opportunity, so its notes and history go with it). If they already have a card on `to`, that one goes
 * to the stage and the `from` card is closed as abandoned. No card anywhere: a new one on `to`.
 */
export async function moveContactToBoard(contactId: string, name: string, from: BoardKey, to: BoardKey, stageId: string) {
  const cfg = ghlConfig()!;
  const [pf, pt] = await Promise.all([buyersPipeline(from), buyersPipeline(to)]);
  if (!pt) throw new Error(missingPipelineMessage(to, await pipelineNames()));
  const cardOn = async (pipelineId: string) => {
    const qs = new URLSearchParams({ location_id: cfg.locationId, pipeline_id: pipelineId, contact_id: contactId, limit: "20" });
    const { opportunities } = await ghl<{ opportunities: RawOpp[] }>(`/opportunities/search?${qs}`);
    return opportunities.find((o) => o.status === "open") ?? opportunities[0] ?? null;
  };
  const [src, dst] = await Promise.all([pf && from !== to ? cardOn(pf.id) : Promise.resolve(null), cardOn(pt.id)]);
  if (dst) {
    await ghl(`/opportunities/${dst.id}`, { method: "PUT", body: { pipelineStageId: stageId, status: "open" } });
    if (src && src.status === "open") await ghl(`/opportunities/${src.id}`, { method: "PUT", body: { status: "abandoned" } });
    return { oppId: dst.id, moved: null as string | null, closed: src?.status === "open" ? src.id : null };
  }
  if (src) {
    await ghl(`/opportunities/${src.id}`, { method: "PUT", body: { pipelineId: pt.id, pipelineStageId: stageId, status: "open" } });
    return { oppId: src.id, moved: src.id, closed: null as string | null };
  }
  const res = await ghl<{ opportunity: { id: string } }>("/opportunities/", {
    method: "POST",
    body: { locationId: cfg.locationId, pipelineId: pt.id, pipelineStageId: stageId, contactId, name, status: "open" },
  });
  return { oppId: res.opportunity.id, moved: null as string | null, closed: null as string | null };
}

/** A new open card for a contact who has none. */
export async function createOpp(pipelineId: string, stageId: string, contactId: string, name: string) {
  const cfg = ghlConfig()!;
  await ghl("/opportunities/", {
    method: "POST",
    body: { locationId: cfg.locationId, pipelineId, pipelineStageId: stageId, contactId, name, status: "open" },
  });
}

/** A GHL contact matched by phone, then email; null when GHL doesn't have them. */
export async function findContact(phone: string | null, email: string | null): Promise<string | null> {
  const cfg = ghlConfig()!;
  const tries = [phone && `number=${encodeURIComponent(phone)}`, email && `email=${encodeURIComponent(email)}`].filter(Boolean);
  for (const q of tries) {
    const res = await ghl<{ contact?: { id: string } | null }>(`/contacts/search/duplicate?locationId=${cfg.locationId}&${q}`).catch(() => null);
    if (res?.contact?.id) return res.contact.id;
  }
  return null;
}

/** One contact in the shape the pipeline card draws, with their Buyers-pipeline card if they have one (id "" when not). */
export async function contactSheet(contactId: string, board: BoardKey = "buyers"): Promise<{ opp: Opp; stages: Stage[] }> {
  const cfg = ghlConfig()!;
  const [p, c] = await Promise.all([buyersPipeline(board), ghl<{ contact: GhlContact }>(`/contacts/${contactId}`).then((r) => r.contact)]);
  const stages = p ? [...p.stages].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)).map((s) => ({ id: s.id, name: s.name })) : [];
  let card: RawOpp | undefined;
  if (p) {
    const qs = new URLSearchParams({ location_id: cfg.locationId, pipeline_id: p.id, contact_id: contactId, limit: "20" });
    const { opportunities } = await ghl<{ opportunities: RawOpp[] }>(`/opportunities/search?${qs}`);
    card = opportunities.find((o) => o.status === "open") ?? opportunities[0];
  }
  const time = (v?: string | null) => (v ? new Date(v).getTime() || 0 : 0);
  const name = c.name || [c.firstName, c.lastName].filter(Boolean).join(" ") || c.companyName || "Unknown";
  const createdAt = time(card?.createdAt) || time(c.dateAdded);
  return {
    stages,
    opp: {
      id: card?.id ?? "",
      name: card?.name || name,
      stageId: card?.pipelineStageId ?? "",
      status: card?.status ?? "open",
      value: null,
      contactId,
      contactName: name,
      assignedTo: c.assignedTo || card?.assignedTo || null,
      company: c.companyName || null,
      phone: c.phone || null,
      email: c.email || null,
      tags: c.tags ?? [],
      source: card?.source || c.source || null,
      createdAt,
      stageAt: time(card?.lastStageChangeAt) || createdAt,
      activityAt: time(card?.updatedAt) || createdAt,
      lastText: null,
      needsReply: false,
      waiting: { text: false, call: false },
      lastOut: null,
      box: null,
      url: ghlContactUrl(contactId),
    },
  };
}

/**
 * A website sign-up's card: at "New Lead" in the Buyers pipeline, unless they already have an open
 * card there (then it's left where the team put it). Returns whether a card was created.
 */
export async function addToNewLead(contactId: string, name: string, source = "Website sign-up", board: BoardKey = "buyers"): Promise<boolean> {
  const cfg = ghlConfig()!;
  const p = await buyersPipeline(board);
  if (!p) throw new Error(missingPipelineMessage(board, await pipelineNames()));
  const qs = new URLSearchParams({ location_id: cfg.locationId, pipeline_id: p.id, contact_id: contactId, limit: "20" });
  const { opportunities } = await ghl<{ opportunities: RawOpp[] }>(`/opportunities/search?${qs}`);
  if (opportunities.some((o) => o.status === "open")) return false;
  const stages = [...p.stages].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const stage = stages.find((s) => /new\s*lead/i.test(s.name)) ?? stages[0];
  if (!stage) throw new Error(`The ${board} pipeline has no stages`);
  await ghl("/opportunities/", {
    method: "POST",
    body: { locationId: cfg.locationId, pipelineId: p.id, pipelineStageId: stage.id, contactId, name, status: "open", source },
  });
  return true;
}
