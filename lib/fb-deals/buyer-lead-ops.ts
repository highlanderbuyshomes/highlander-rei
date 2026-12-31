import { ensureLineColumns, sql } from "@/lib/hub/db";
import { BOARDS, type BoardKey } from "@/lib/hub/boards";
import { buyersPipeline, loadBuyerRecords } from "@/lib/hub/ghl-buyers";
import { addContactNote, contactDnd, contactName, getContact, ghl, ghlConfig, logConversationSms, updateContact, type GhlContact } from "@/lib/hub/ghl";
import { findContact } from "@/lib/hub/ghl-pipeline";
import { ghlRowId } from "@/lib/hub/ghl-inbox";
import { isOptedOut } from "@/lib/hub/sms-optout";
import { telnyxSms, textLines } from "@/lib/hub/text-lines";
import { logOutboundTelnyx, telnyxRowId } from "@/lib/hub/telnyx-activity";
import { numberKey } from "@/lib/hub/number-roles";
import { e164, hasRealLastName, iso, parseIso, resolveLine, sameLine } from "@/lib/hub/telnyx-line";
import { FB_DEALS_NUMBER } from "./model";
import { loadInquiries } from "./store";

// Buyer Lead Manager operations behind the MCP tools: missed calls, inbound texts, threads, lookup, SMS.

export const DEFAULT_LINE = FB_DEALS_NUMBER;
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

type Fail = { error: string };
const fail = (error: string): Fail => ({ error });

const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const digits = (p: string | null | undefined) => numberKey(p ?? "");

function limitOf(v: unknown) {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : DEFAULT_LIMIT;
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_LIMIT;
  return Math.min(MAX_LIMIT, Math.round(n));
}

/** Receiving line: omitted → Facebook buyer number; "all" → every line. */
export function lineFilter(v: unknown): { line: string | null; all: boolean } | Fail {
  if (v == null || v === "") return { line: DEFAULT_LINE, all: false };
  if (typeof v !== "string") return fail("line must be a phone number or \"all\"");
  if (v.trim().toLowerCase() === "all") return { line: null, all: true };
  const n = e164(v);
  return n ? { line: n, all: false } : fail("line must be a 10-digit US number, or \"all\"");
}

function contactIdOf(buyerId: string | null | undefined, stored: string | null | undefined) {
  if (stored) return stored;
  return buyerId?.startsWith("ghl:") ? buyerId.slice(4) : null;
}

async function repliesAfter(buyerId: string, at: number) {
  const rows = await sql`SELECT 1 FROM hub_buyer_replies WHERE buyer_id = ${buyerId} AND outgoing AND at > ${at} LIMIT 1`.catch(() => []);
  return rows.length > 0;
}

function handledOf(mark: { handled?: boolean | null; read_at?: unknown } | undefined, at: number, replied: boolean) {
  if (replied) return true;
  if (mark?.handled) return true;
  return Number(mark?.read_at ?? 0) >= at;
}

async function marksFor(ids: string[]) {
  if (!ids.length) return new Map<string, { handled: boolean; read_at: number | null; name: string | null }>();
  const rows = await sql`SELECT buyer_id, handled, read_at, name FROM hub_buyer_marks WHERE buyer_id = ANY(${ids})`.catch(() => []);
  return new Map(rows.map((m) => [m.buyer_id as string, { handled: !!m.handled, read_at: m.read_at == null ? null : Number(m.read_at), name: (m.name as string | null) ?? null }]));
}

async function buyersFor(ids: string[]) {
  if (!ids.length) return new Map<string, { name: string; phone: string | null; email: string | null }>();
  const rows = await sql`SELECT id, name, phone, email FROM hub_buyers WHERE id = ANY(${ids})`.catch(() => []);
  return new Map(rows.map((b) => [b.id as string, { name: (b.name as string) || "", phone: (b.phone as string | null) ?? null, email: (b.email as string | null) ?? null }]));
}

/** Historical inbound texts with no stored line: keep them when they belong to a Facebook buyer. */
async function historicalFbText(phone: string | null, buyerId: string) {
  const key = digits(phone);
  if (key.length === 10) {
    const hit = (await loadInquiries().catch(() => [])).some((i) => i.kind === "text" && digits(i.phone) === key);
    if (hit) return true;
  }
  if (buyerId.startsWith("ghl:")) {
    const [row] = await sql`SELECT contact FROM hub_ghl_buyers WHERE contact_id = ${buyerId.slice(4)}`.catch(() => []);
    const tags = ((row?.contact as { tags?: string[] } | null)?.tags ?? []).map((t) => t.toLowerCase());
    if (tags.includes("facebook deal") || tags.includes("buyer")) return true;
    const source = ((row?.contact as { source?: string } | null)?.source ?? "").toLowerCase();
    if (source.includes("facebook")) return true;
  }
  return false;
}

async function matchesLine(want: string | null, all: boolean, stored: string | null, note: string | null, phone: string | null, buyerId: string, inboundText: boolean) {
  if (all) return { line: resolveLine(stored, note), lineKnown: !!(stored || resolveLine(null, note)), keep: true };
  const line = resolveLine(stored, note);
  if (line) return { line, lineKnown: true, keep: sameLine(line, want) };
  // Unknown historical text: include on the default Facebook line when we can tie it to a buyer lead.
  if (inboundText && sameLine(want, DEFAULT_LINE) && (await historicalFbText(phone, buyerId))) {
    return { line: DEFAULT_LINE, lineKnown: false, keep: true };
  }
  return { line: null, lineKnown: false, keep: false };
}

export async function listMissedCalls(a: Record<string, unknown>) {
  const since = parseIso(a.since);
  if (since == null) return fail("since is required as an ISO timestamp");
  const filter = lineFilter(a.line ?? a.to);
  if ("error" in filter) return filter;
  await ensureLineColumns().catch(() => null);
  const limit = limitOf(a.limit);
  const cap = Math.min(MAX_LIMIT * 4, 400);
  const rows = await sql`
    SELECT c.id, c.buyer_id, c.contact_id, c.note, c.at, c.line, c.outcome
    FROM hub_buyer_calls c
    WHERE c.outcome = 'missed' AND c.at >= ${since}
    ORDER BY c.at DESC
    LIMIT ${cap}`.catch(() =>
    sql`
      SELECT c.id, c.buyer_id, c.contact_id, c.note, c.at, c.outcome
      FROM hub_buyer_calls c
      WHERE c.outcome = 'missed' AND c.at >= ${since}
      ORDER BY c.at DESC
      LIMIT ${cap}`.catch(() => []),
  );
  const ids = [...new Set(rows.map((r) => r.buyer_id as string))];
  const [buyers, marks] = await Promise.all([buyersFor(ids), marksFor(ids)]);
  const out = [];
  for (const r of rows) {
    const buyerId = r.buyer_id as string;
    const b = buyers.get(buyerId);
    const phone = b?.phone ?? null;
    const match = await matchesLine(filter.line, filter.all, (r.line as string | null) ?? null, (r.note as string | null) ?? null, phone, buyerId, false);
    if (!match.keep) continue;
    const at = Number(r.at);
    const replied = await repliesAfter(buyerId, at);
    const mark = marks.get(buyerId);
    out.push({
      id: r.id as string,
      phone,
      name: mark?.name || b?.name || null,
      at: iso(at),
      line: match.line,
      lineKnown: match.lineKnown,
      details: (r.note as string | null) ?? "Missed call",
      handled: handledOf(mark, at, replied),
      replied,
      contactId: contactIdOf(buyerId, (r.contact_id as string | null) ?? null),
    });
    if (out.length >= limit) break;
  }
  return { line: filter.all ? "all" : filter.line, since: iso(since), calls: out };
}

export async function listInboundTexts(a: Record<string, unknown>) {
  const since = parseIso(a.since);
  if (since == null) return fail("since is required as an ISO timestamp");
  const filter = lineFilter(a.line ?? a.to);
  if ("error" in filter) return filter;
  await ensureLineColumns().catch(() => null);
  const limit = limitOf(a.limit);
  const cap = Math.min(MAX_LIMIT * 4, 400);
  const rows = await sql`
    SELECT r.activity_id, r.buyer_id, r.body, r.at, r.media, r.line
    FROM hub_buyer_replies r
    WHERE NOT r.outgoing AND r.at >= ${since} AND r.activity_id NOT LIKE 'telnyx:call:%'
    ORDER BY r.at DESC
    LIMIT ${cap}`.catch(() =>
    sql`
      SELECT r.activity_id, r.buyer_id, r.body, r.at, r.media
      FROM hub_buyer_replies r
      WHERE NOT r.outgoing AND r.at >= ${since} AND r.activity_id NOT LIKE 'telnyx:call:%'
      ORDER BY r.at DESC
      LIMIT ${cap}`.catch(() => []),
  );
  const ids = [...new Set(rows.map((r) => r.buyer_id as string))];
  const [buyers, marks] = await Promise.all([buyersFor(ids), marksFor(ids)]);
  const out = [];
  for (const r of rows) {
    const buyerId = r.buyer_id as string;
    const b = buyers.get(buyerId);
    const phone = b?.phone ?? null;
    const match = await matchesLine(filter.line, filter.all, (r.line as string | null) ?? null, null, phone, buyerId, true);
    if (!match.keep) continue;
    const at = Number(r.at);
    const replied = await repliesAfter(buyerId, at);
    const mark = marks.get(buyerId);
    out.push({
      id: r.activity_id as string,
      phone,
      name: mark?.name || b?.name || null,
      at: iso(at),
      line: match.line,
      lineKnown: match.lineKnown,
      body: (r.body as string) ?? "",
      media: (r.media as string[]) ?? [],
      handled: handledOf(mark, at, replied),
      replied,
      contactId: contactIdOf(buyerId, null),
    });
    if (out.length >= limit) break;
  }
  return { line: filter.all ? "all" : filter.line, since: iso(since), texts: out };
}

async function threadsFor(phone: string | null, contactId: string | null) {
  const ids = new Set<string>();
  if (contactId) ids.add(ghlRowId(contactId));
  if (phone) {
    const key = digits(phone);
    ids.add(telnyxRowId(phone));
    const rows = await sql`SELECT id, phone FROM hub_buyers`.catch(() => []);
    for (const r of rows) if (digits(r.phone as string) === key) ids.add(r.id as string);
    if (!contactId && ghlConfig()) {
      const found = await findContact(e164(phone) ?? phone, null).catch(() => null);
      if (found) {
        contactId = found;
        ids.add(ghlRowId(found));
      }
    }
  }
  return { ids: [...ids], contactId };
}

export async function getConversation(a: Record<string, unknown>) {
  const phone = str(a.phone, 30);
  let contactId = str(a.contact_id, 80);
  if (contactId?.startsWith("ghl:")) contactId = contactId.slice(4);
  if (!phone && !contactId) return fail("phone or contact_id is required");
  await ensureLineColumns().catch(() => null);
  const found = await threadsFor(phone, contactId);
  contactId = found.contactId;
  if (!found.ids.length) return { phone, contactId, items: [] };
  const [texts, calls, buyers] = await Promise.all([
    sql`SELECT activity_id, buyer_id, body, at, outgoing, status, media, line FROM hub_buyer_replies WHERE buyer_id = ANY(${found.ids}) ORDER BY at`.catch(() =>
      sql`SELECT activity_id, buyer_id, body, at, outgoing, status, media FROM hub_buyer_replies WHERE buyer_id = ANY(${found.ids}) ORDER BY at`.catch(() => []),
    ),
    sql`SELECT id, buyer_id, contact_id, outcome, note, at, line FROM hub_buyer_calls WHERE buyer_id = ANY(${found.ids}) ORDER BY at`.catch(() =>
      sql`SELECT id, buyer_id, contact_id, outcome, note, at FROM hub_buyer_calls WHERE buyer_id = ANY(${found.ids}) ORDER BY at`.catch(() => []),
    ),
    buyersFor(found.ids),
  ]);
  const items = [
    ...texts.map((r) => {
      const call = (r.activity_id as string).startsWith("telnyx:call:");
      return {
        kind: call ? ("call" as const) : ("sms" as const),
        id: r.activity_id as string,
        at: iso(Number(r.at)),
        atMs: Number(r.at),
        outgoing: !!r.outgoing,
        body: (r.body as string) ?? "",
        line: resolveLine((r.line as string | null) ?? null, call ? (r.body as string) : null),
        media: (r.media as string[]) ?? [],
        status: (r.status as string | null) ?? null,
      };
    }),
    ...calls
      .filter((c) => {
        const id = c.id as string;
        const session = id.startsWith("telnyx:") ? id.slice(7) : id;
        return !texts.some((t) => t.activity_id === `telnyx:call:${session}` || t.activity_id === id);
      })
      .map((c) => ({
        kind: "call" as const,
        id: c.id as string,
        at: iso(Number(c.at)),
        atMs: Number(c.at),
        outgoing: false,
        body: (c.note as string | null) ?? `Call (${c.outcome})`,
        line: resolveLine((c.line as string | null) ?? null, (c.note as string | null) ?? null),
        media: [] as string[],
        status: (c.outcome as string | null) ?? null,
      })),
  ]
    .sort((a, b) => a.atMs - b.atMs)
    .map((item) => ({
      kind: item.kind,
      id: item.id,
      at: item.at,
      outgoing: item.outgoing,
      body: item.body,
      line: item.line,
      media: item.media,
      status: item.status,
    }));
  const thread = [...buyers.values()][0];
  return {
    phone: phone ?? thread?.phone ?? null,
    contactId,
    name: thread?.name ?? null,
    items,
  };
}

type OppHit = {
  pipeline: string;
  board: BoardKey;
  stage: string | null;
  stageId: string | null;
  status: string | null;
  source: string | null;
  createdAt: string | null;
  oppId: string | null;
  oppName: string | null;
};

async function cardsFor(contactId: string): Promise<OppHit[]> {
  if (!ghlConfig()) return [];
  const cfg = ghlConfig()!;
  const hits: OppHit[] = [];
  for (const b of BOARDS) {
    const p = await buyersPipeline(b.key).catch(() => null);
    if (!p) continue;
    const qs = new URLSearchParams({ location_id: cfg.locationId, pipeline_id: p.id, contact_id: contactId, limit: "20", status: "all" });
    const { opportunities } = await ghl<{ opportunities: { id: string; name?: string; pipelineStageId: string; status: string; source?: string | null; createdAt?: string }[] }>(`/opportunities/search?${qs}`).catch(() => ({ opportunities: [] }));
    const stages = new Map(p.stages.map((s) => [s.id, s.name]));
    for (const o of opportunities) {
      hits.push({
        pipeline: b.label,
        board: b.key,
        stage: stages.get(o.pipelineStageId) ?? null,
        stageId: o.pipelineStageId,
        status: o.status,
        source: o.source ?? null,
        createdAt: o.createdAt ?? null,
        oppId: o.id,
        oppName: o.name ?? null,
      });
    }
  }
  return hits;
}

async function localCards(phone: string, contactId: string | null) {
  const key = digits(phone);
  const hits: OppHit[] = [];
  for (const b of BOARDS) {
    const { buyers } = await loadBuyerRecords(b.key).catch(() => ({ buyers: [] as Awaited<ReturnType<typeof loadBuyerRecords>>["buyers"] }));
    for (const rec of buyers) {
      if (contactId && rec.contactId === contactId) {
        hits.push({
          pipeline: b.label,
          board: b.key,
          stage: rec.stageId ?? null,
          stageId: rec.stageId ?? null,
          status: "open",
          source: rec.source ?? null,
          createdAt: rec.createdAt ? iso(rec.createdAt) : null,
          oppId: null,
          oppName: rec.oppName ?? rec.name,
        });
      } else if (!contactId && digits(rec.phone) === key) {
        hits.push({
          pipeline: b.label,
          board: b.key,
          stage: rec.stageId ?? null,
          stageId: rec.stageId ?? null,
          status: "open",
          source: rec.source ?? null,
          createdAt: rec.createdAt ? iso(rec.createdAt) : null,
          oppId: null,
          oppName: rec.oppName ?? rec.name,
        });
      }
    }
  }
  return hits;
}

function autoCreatedHow(source: string | null, cards: OppHit[]) {
  const src = (source ?? "").toLowerCase();
  const cardSrc = cards.map((c) => (c.source ?? "").toLowerCase()).join(" ");
  if (src.includes("facebook") || cardSrc.includes("facebook post lead")) return "Facebook Post Lead webhook (first text or missed call to (480) 919-2344)";
  if (src.includes("telnyx missed") || cardSrc.includes("telnyx")) return "Telnyx missed-call webhook";
  if (src.includes("telnyx text")) return "Telnyx inbound-text webhook";
  return null;
}

export async function lookupLead(a: Record<string, unknown>) {
  const phoneRaw = str(a.phone, 30);
  if (!phoneRaw) return fail("phone is required");
  const phone = e164(phoneRaw) ?? phoneRaw;
  const optedOut = await isOptedOut(phone).catch(() => false);
  let contact: GhlContact | null = null;
  let contactId: string | null = null;
  if (ghlConfig()) {
    contactId = await findContact(phone, null).catch(() => null);
    if (contactId) contact = await getContact(contactId).catch(() => null);
  }
  const cards = contactId ? await cardsFor(contactId) : await localCards(phone, contactId);
  const open = cards.filter((c) => !c.status || c.status === "open");
  const primary = open.find((c) => c.board === "buyers") ?? open[0] ?? cards[0] ?? null;
  const records = await Promise.all(BOARDS.map((b) => loadBuyerRecords(b.key).catch(() => ({ buyers: [] as Awaited<ReturnType<typeof loadBuyerRecords>>["buyers"] }))));
  const rec = records.flatMap((r) => r.buyers).find((b) => (contactId && b.contactId === contactId) || digits(b.phone) === digits(phone));
  const firstName = contact?.firstName ?? rec?.name?.split(/\s+/)[0] ?? null;
  const lastName = contact?.lastName ?? (rec?.name?.split(/\s+/).slice(1).join(" ") || null);
  const realLast = hasRealLastName(lastName, phone);
  const how = autoCreatedHow(contact?.source ?? rec?.source ?? null, cards);
  const createdAt = contact?.dateAdded ?? primary?.createdAt ?? null;
  const dnd = contact ? contactDnd(contact) : false;
  const tags = (contact?.tags ?? rec?.tags ?? []).map((t) => t.toLowerCase());
  const smsOptOut = optedOut || tags.includes("sms opt-out");
  return {
    found: !!(contactId || rec || cards.length),
    firstName: firstName || null,
    lastName: lastName || null,
    email: contact?.email ?? rec?.email ?? null,
    phone: contact?.phone ?? rec?.phone ?? phone,
    pipeline: primary?.pipeline ?? null,
    stage: primary?.stage ?? null,
    notes: rec?.notes || null,
    criteria: rec
      ? {
          cities: rec.cities,
          minBeds: rec.minBeds,
          minBaths: rec.minBaths,
          minSqft: rec.minSqft,
          maxSqft: rec.maxSqft,
          funding: rec.funding,
          priceRanges: rec.priceRanges,
        }
      : null,
    dnd,
    smsOptOut,
    contactId,
    opportunities: cards,
    createdAt,
    createdHow: how,
    contactSource: contact?.source ?? rec?.source ?? null,
    hasRealLastName: realLast,
    autoCreatedLead: !!how && !realLast,
    needsLastName: !realLast,
  };
}

async function resolveContact(a: Record<string, unknown>) {
  let contactId = str(a.contact_id, 80);
  if (contactId?.startsWith("ghl:")) contactId = contactId.slice(4);
  const phone = str(a.phone, 30);
  if (!contactId && phone && ghlConfig()) contactId = await findContact(e164(phone) ?? phone, null).catch(() => null);
  return { contactId, phone };
}

export async function updateLead(a: Record<string, unknown>) {
  const { contactId, phone } = await resolveContact(a);
  if (!contactId) return fail("No GHL contact for that phone or contact_id");
  if (!ghlConfig()) return fail("GHL isn't connected");
  const firstName = str(a.first_name, 80);
  const lastName = str(a.last_name, 80);
  const email = str(a.email, 120);
  const notes = str(a.notes, 4000) ?? str(a.criteria, 4000);
  if (!firstName && !lastName && !email && !notes) return fail("Pass first_name, last_name, email, notes, or criteria");
  const patch: { firstName?: string; lastName?: string; email?: string } = {};
  if (firstName) patch.firstName = firstName;
  if (lastName) patch.lastName = lastName;
  if (email) patch.email = email;
  if (Object.keys(patch).length) await updateContact(contactId, patch);
  if (notes) {
    await addContactNote(contactId, notes);
    const profileId = `g:${contactId}`;
    await sql`
      INSERT INTO hub_buyer_profiles (buyer_id, notes) VALUES (${profileId}, ${notes})
      ON CONFLICT (buyer_id) DO UPDATE SET notes = CASE WHEN hub_buyer_profiles.notes = '' THEN EXCLUDED.notes ELSE hub_buyer_profiles.notes || E'\n' || EXCLUDED.notes END, updated_at = now()`.catch(() => null);
  }
  const name = [firstName, lastName].filter(Boolean).join(" ");
  if (name || email) {
    await sql`UPDATE hub_buyers SET name = COALESCE(NULLIF(${name}, ''), name), email = COALESCE(${email}, email) WHERE id = ${ghlRowId(contactId)}`.catch(() => null);
  }
  const contact = await getContact(contactId).catch(() => null);
  return {
    ok: true,
    contactId,
    firstName: contact?.firstName ?? firstName,
    lastName: contact?.lastName ?? lastName,
    email: contact?.email ?? email,
    name: contact ? contactName(contact) : name,
    phone: contact?.phone ?? phone,
  };
}

async function allowedFrom(from: string) {
  if (sameLine(from, DEFAULT_LINE)) return true;
  const lines = await textLines().catch(() => []);
  return lines.some((l) => l.via === "telnyx" && sameLine(l.number, from) && !l.disabled);
}

export async function sendBuyerSms(a: Record<string, unknown>) {
  const toRaw = str(a.to, 30) ?? str(a.phone, 30);
  const text = str(a.text, 1600) ?? str(a.message, 1600);
  if (!toRaw || !text) return fail("to (or phone) and text are required");
  const to = e164(toRaw);
  if (!to) return fail("to must be a 10-digit US phone number");
  const from = e164(str(a.from, 30) ?? str(a.line, 30) ?? DEFAULT_LINE);
  if (!from) return fail("from must be a 10-digit US Telnyx number");
  if (!(await allowedFrom(from))) return fail(`Can't send from ${from}: use ${DEFAULT_LINE} or another Highlander Telnyx line`);
  if (await isOptedOut(to)) return fail("They replied STOP, so Highlander won't text them. They can text START to opt back in.");
  let contactId: string | null = str(a.contact_id, 80);
  if (contactId?.startsWith("ghl:")) contactId = contactId.slice(4);
  if (!contactId && ghlConfig()) contactId = await findContact(to, null).catch(() => null);
  if (contactId && ghlConfig()) {
    const contact = await getContact(contactId).catch(() => null);
    if (contact && contactDnd(contact)) return fail("This contact is on Do Not Disturb in GHL, so Highlander won't text them.");
    const tags = (contact?.tags ?? []).map((t) => t.toLowerCase());
    if (tags.includes("sms opt-out")) return fail("This contact is tagged sms opt-out in GHL, so Highlander won't text them.");
    const [row] = await sql`SELECT dnd FROM hub_buyers WHERE id = ${ghlRowId(contactId)}`.catch(() => []);
    if (row?.dnd) return fail("This contact is on Do Not Disturb, so Highlander won't text them.");
  }
  await telnyxSms(from, to, text);
  const at = Date.now();
  let ghlMessageId: string | null = null;
  if (contactId && ghlConfig()) {
    const logged = await logConversationSms(contactId, text, "outbound", at).catch(() => null);
    ghlMessageId = logged?.messageId ?? null;
    if (!logged) await addContactNote(contactId, `Texted from Telnyx ${from}:\n${text}`).catch(() => null);
  }
  const activityId = ghlMessageId ? `ghl:${ghlMessageId}` : `telnyx:out:${at}:${digits(to)}`;
  await logOutboundTelnyx({ contactId, phone: to, from, text, activityId, at });
  return { ok: true, to, from, contactId, activityId, at: iso(at) };
}

export async function markHandled(a: Record<string, unknown>) {
  const phone = str(a.phone, 30);
  let contactId = str(a.contact_id, 80);
  if (contactId?.startsWith("ghl:")) contactId = contactId.slice(4);
  const activityId = str(a.activity_id, 120) ?? str(a.call_id, 120);
  if (!phone && !contactId && !activityId) return fail("phone, contact_id, or activity_id is required");
  await ensureLineColumns().catch(() => null);
  const found = await threadsFor(phone, contactId);
  let ids = found.ids;
  if (activityId) {
    const [call] = await sql`SELECT buyer_id FROM hub_buyer_calls WHERE id = ${activityId}`.catch(() => []);
    const [reply] = await sql`SELECT buyer_id FROM hub_buyer_replies WHERE activity_id = ${activityId}`.catch(() => []);
    const buyerId = (call?.buyer_id as string | undefined) ?? (reply?.buyer_id as string | undefined);
    if (buyerId) ids = [...new Set([...ids, buyerId])];
  }
  if (!ids.length) return fail("No thread found for that phone, contact, or call");
  const at = Date.now();
  for (const id of ids) {
    await sql`
      INSERT INTO hub_buyer_marks (buyer_id, handled, read_at) VALUES (${id}, true, ${at})
      ON CONFLICT (buyer_id) DO UPDATE SET handled = true, read_at = GREATEST(COALESCE(hub_buyer_marks.read_at, 0), EXCLUDED.read_at)`;
  }
  return { ok: true, handled: true, threads: ids, contactId: found.contactId, at: iso(at) };
}
