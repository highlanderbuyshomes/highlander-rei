// The Dashboard's data: THC's Control Center speed-to-lead view (src/app/admin/control-center.tsx) rebuilt on the
// four GHL pipelines. Everything comes from what the hub already reads or mirrors: each board's cards
// (loadPipeline, mirrored to hub_ghl_<board>), GHL's conversation list (cached 2 min in ghl-pipeline.ts), and the
// per-contact call/text facts the inbox sync stores in kv `ghl_activity`. No extra GHL calls besides the
// team list (cached 10 min). Metric definitions: lib/hub/speed-to-lead.ts.
import { kvGet, sql } from "./db";
import { ghlConfig, locationUsers, type GhlUser } from "./ghl";
import { crmTeam } from "./team";
import { conversations, loadPipeline, type ConvRow, type Opp } from "./ghl-pipeline";
import { ACTIVITY_KEY } from "./ghl-inbox";
import { BOARDS, boardOf, type BoardKey } from "./boards";
import { DAY, RANGES, isHot, messageKind, type Activity, type DashLead, type Dismissed, type Touch } from "./speed-to-lead";

export type DashboardData = {
  connected: boolean;
  /** Boards that couldn't load (pipeline missing in GHL, GHL error). */
  errors: { key: BoardKey; error: string }[];
  leads: DashLead[];
  users: GhlUser[];
  dismissed: Dismissed;
};

export const DISMISSED_KEY = "dashboard_dismissed";
/** Oldest card the page needs: the longest window on the ⋯ menu. Older cards only matter while open (awaiting / hot). */
const KEEP_MS = Math.max(...RANGES.map((r) => r.days)) * DAY;

let usersCache: { at: number; users: GhlUser[] } | null = null;
async function team(): Promise<GhlUser[]> {
  if (usersCache && Date.now() - usersCache.at < 10 * 60_000) return usersCache.users;
  const users = await crmTeam(await locationUsers());
  usersCache = { at: Date.now(), users };
  return users;
}

/** kv `dashboard_dismissed` (contactId → ISO time) as ms. */
export async function loadDismissed(): Promise<Dismissed> {
  const raw = (await kvGet<Record<string, string>>(DISMISSED_KEY).catch(() => null)) ?? {};
  const out: Dismissed = {};
  for (const [id, iso] of Object.entries(raw)) {
    const t = new Date(iso).getTime();
    if (Number.isFinite(t)) out[id] = t;
  }
  return out;
}

/** Address (or nothing) per contact from the board's mirror; source too when the card has none. */
async function contactBits(key: BoardKey, ids: string[]) {
  const out = new Map<string, { address: string | null; source: string | null }>();
  if (!ids.length) return out;
  const rows = await sql`
    SELECT contact_id, contact->>'address1' AS a, contact->>'city' AS c, contact->>'state' AS s, contact->>'postalCode' AS z, contact->>'source' AS src
    FROM ${sql.unsafe(boardOf(key).table)} WHERE contact_id = ANY(${ids}) AND contact IS NOT NULL`.catch(() => []);
  for (const r of rows) {
    const tail = [r.c, [r.s, r.z].filter(Boolean).join(" ")].filter((x) => x && String(x).trim()).join(", ");
    const address = [r.a, tail].filter((x) => x && String(x).trim()).join(", ") || null;
    out.set(String(r.contact_id), { address, source: r.src || null });
  }
  return out;
}

async function starredContacts(): Promise<Set<string>> {
  const rows = await sql`SELECT buyer_id FROM hub_buyer_marks WHERE starred AND buyer_id LIKE 'ghl:%'`.catch(() => []);
  return new Set(rows.map((r) => String(r.buyer_id).slice(4)));
}

/** A contact's one card per board: the open one, else the newest. */
function oneCardEach(opps: Opp[]) {
  const best = new Map<string, Opp>();
  for (const o of opps) {
    const cur = best.get(o.contactId);
    if (!cur || (o.status === "open" && cur.status !== "open") || (o.status === cur.status && o.createdAt > cur.createdAt)) best.set(o.contactId, o);
  }
  return [...best.values()];
}

/**
 * A card as a Dashboard row. The stored activity is the detail; GHL's conversation list fills in when the
 * inbox sync hasn't read that thread yet (latest message direction/type, last outbound date).
 */
export function toLead(
  key: BoardKey,
  o: Opp,
  stages: { id: string; name: string }[],
  x: { activity?: Activity; conv?: ConvRow; starred: boolean },
): DashLead {
  const a = x.activity;
  let lastIn: Touch | null = a?.lastIn ?? null;
  const c = x.conv;
  if (c?.lastMessageDirection === "inbound" && c.lastMessageDate && c.lastMessageDate > (lastIn?.at ?? 0)) {
    lastIn = { at: Number(c.lastMessageDate), kind: messageKind(c.lastMessageType) ?? "text" };
  }
  let lastOut: Touch | null = a?.lastOut ?? null;
  if (o.lastOut && o.lastOut > (lastOut?.at ?? 0)) {
    const kind = c?.lastMessageDirection === "outbound" && Number(c.lastMessageDate) === o.lastOut ? messageKind(c.lastMessageType) : null;
    lastOut = { at: o.lastOut, kind: kind ?? lastOut?.kind ?? "text" };
  }
  const stageIdx = stages.findIndex((s) => s.id === o.stageId);
  return {
    id: o.id,
    contactId: o.contactId,
    board: key,
    name: o.contactName || o.name,
    // Sellers: the property address, which is the card's name in GHL (else the contact's address, below).
    // Other boards: nothing under the name. Never the phone number.
    sub: key === "sellers" && o.name && o.name !== o.contactName ? o.name : null,
    stage: stages[stageIdx]?.name ?? "—",
    firstStage: stageIdx <= 0,
    open: o.status === "open",
    source: o.source || null,
    reps: o.assignedTo ? [o.assignedTo] : [],
    hot: isHot(o.tags, x.starred),
    createdAt: o.createdAt,
    lastIn,
    lastOut,
    firstOut: a?.firstOut ?? null,
    touches: a ? { call: a.calls, text: a.texts } : null,
  };
}

/** Only rows some tile or tab can show: created inside the longest window, or open and hot / waiting on us. */
export const needed = (l: DashLead, now: number) =>
  now - l.createdAt < KEEP_MS || (l.open && (l.hot || (!!l.lastIn && l.lastIn.at > (l.lastOut?.at ?? 0))));

/** Every board's rows. No GHL token: empty, and no GHL or database reads. */
export async function dashboardData(now = Date.now()): Promise<DashboardData> {
  if (!ghlConfig()) return { connected: false, errors: [], leads: [], users: [], dismissed: {} };
  const [results, activity, starred, users, dismissed] = await Promise.all([
    Promise.all(BOARDS.map(async (b) => ({ key: b.key, res: await loadPipeline(b.key) }))),
    kvGet<Record<string, Activity>>(ACTIVITY_KEY).catch(() => null),
    starredContacts(),
    team().catch(() => [] as GhlUser[]),
    loadDismissed(),
  ]);
  // loadPipeline just filled the 2-minute conversation cache; this reads it.
  const convs = new Map((await conversations().catch(() => [] as ConvRow[])).map((c) => [c.contactId, c]));
  const errors: DashboardData["errors"] = [];
  const leads: DashLead[] = [];
  for (const { key, res } of results) {
    if (!res.pipeline) {
      if (res.error) errors.push({ key, error: res.error });
      continue;
    }
    const stages = res.pipeline.stages;
    const rows = oneCardEach(res.pipeline.opps)
      .map((o) => toLead(key, o, stages, { activity: activity?.[o.contactId], conv: convs.get(o.contactId), starred: starred.has(o.contactId) }))
      .filter((l) => needed(l, now));
    const bits = await contactBits(key, rows.map((l) => l.contactId));
    for (const l of rows) {
      const b = bits.get(l.contactId);
      leads.push({ ...l, sub: key === "sellers" ? l.sub || b?.address || null : null, source: l.source || b?.source || null });
    }
  }
  return { connected: true, errors, leads, users, dismissed };
}
