/**
 * The dialer's storage (hub_kv, plus hub_buyer_calls for the call log) and its GHL calls. Rules live in
 * lib/hub/dialer.ts. No migrations: everything new is a hub_kv key.
 *
 * kv keys:
 * - dialer_outcome_tags  { [outcomeId]: { label, tag } }
 * - dialer_lists         ListInfo[] (newest first, MAX_LISTS kept)
 * - dialer_list:<id>     ListRow[]
 * - dialer_smartlists    SmartList[]
 * - dialer_positions     { [sourceKey]: { done: string[], at } }
 */
import { kvGet, kvSet, sql } from "./db";
import { addContactNote, addTags, ghl, ghlConfig, locationTags, removeTags, type GhlContact } from "./ghl";
import { buyersPipeline } from "./ghl-buyers";
import { ACTIVITY_KEY } from "./ghl-inbox";
import { boardOf, type BoardKey } from "./boards";
import type { Activity } from "./speed-to-lead";
import {
  MAX_LISTS,
  MAX_LIST_ROWS,
  MAX_SEARCH,
  bumpActivity,
  cleanTags,
  normalizePhone,
  outcomesFrom,
  rowContact,
  tagSearchFilters,
  upsertPayload,
  uploadTags,
  type DialContact,
  type ListInfo,
  type ListRow,
  type Outcome,
  type OutcomeOverrides,
  type SmartList,
  type TagRule,
} from "./dialer";

export const KV = {
  outcomes: "dialer_outcome_tags",
  lists: "dialer_lists",
  list: (id: string) => `dialer_list:${id}`,
  smart: "dialer_smartlists",
  positions: "dialer_positions",
} as const;

export async function loadOutcomes(): Promise<Outcome[]> {
  return outcomesFrom(await kvGet<OutcomeOverrides>(KV.outcomes).catch(() => null));
}

export async function saveOutcomes(outcomes: Outcome[]) {
  await kvSet(KV.outcomes, Object.fromEntries(outcomes.map((o) => [o.id, { label: o.label, tag: o.tag }])));
}

// ---- lists

export async function listIndex(): Promise<ListInfo[]> {
  return (await kvGet<ListInfo[]>(KV.lists).catch(() => null)) ?? [];
}

/** Save a new list; only the MAX_LISTS newest are kept (older rows are deleted too). */
export async function saveList(name: string, rows: ListRow[], board?: BoardKey): Promise<ListInfo> {
  const info: ListInfo = { id: crypto.randomUUID(), name, createdAt: Date.now(), count: rows.length, ...(board ? { board } : {}) };
  await kvSet(KV.list(info.id), rows.slice(0, MAX_LIST_ROWS));
  const all = [info, ...(await listIndex())];
  await kvSet(KV.lists, all.slice(0, MAX_LISTS));
  const gone = all.slice(MAX_LISTS).map((l) => KV.list(l.id));
  if (gone.length) await sql`DELETE FROM hub_kv WHERE key = ANY(${gone})`;
  return info;
}

/** Change who a saved list is (Sellers, Buyers, Investors, Agent Outreach). */
export async function setListBoard(id: string, board: BoardKey): Promise<ListInfo | null> {
  const all = await listIndex();
  const i = all.findIndex((l) => l.id === id);
  if (i === -1) return null;
  all[i] = { ...all[i], board };
  await kvSet(KV.lists, all);
  return all[i];
}

export async function deleteList(id: string) {
  await kvSet(KV.lists, (await listIndex()).filter((l) => l.id !== id));
  await sql`DELETE FROM hub_kv WHERE key = ${KV.list(id)}`;
}

export async function listRows(id: string): Promise<ListRow[] | null> {
  return kvGet<ListRow[]>(KV.list(id));
}

/** Patch one row (its GHL contact id, DNC). */
async function patchRow(listId: string, i: number, patch: Partial<ListRow>) {
  const rows = await listRows(listId);
  if (!rows?.[i]) return;
  rows[i] = { ...rows[i], ...patch };
  await kvSet(KV.list(listId), rows);
}

// ---- call history (hub_buyer_calls; buyer_id = "dialer:<contact key>")

const callId = (key: string) => `dialer:${key}`;

/**
 * An uploaded row dialed in the Single Line Dialer (record id "dialer:row:<list>:<n>") → its GHL contact,
 * made on first need (a call, note, tag or text) and kept on the row. Null when the id isn't an uploaded row.
 */
export async function rowGhlContact(recordId: string): Promise<string | null> {
  const m = /^dialer:row:([0-9a-f-]{36}):(\d{1,5})$/.exec(recordId);
  if (!m) return null;
  const cfg = ghlConfig();
  if (!cfg) throw new Error("GHL isn't connected");
  const i = Number(m[2]);
  const row = (await listRows(m[1]))?.[i];
  if (!row) throw new Error("That list row is gone");
  if (row.contactId) return row.contactId;
  const res = await ghl<{ contact: { id: string } }>("/contacts/upsert", { method: "POST", body: upsertPayload(row, cfg.locationId) });
  await addTags(res.contact.id, uploadTags([]));
  await patchRow(m[1], i, { contactId: res.contact.id });
  return res.contact.id;
}

/** Latest dialer call per contact key. */
export async function lastCalls(keys: string[]): Promise<Map<string, { at: number; outcome: string }>> {
  const out = new Map<string, { at: number; outcome: string }>();
  if (!keys.length) return out;
  const rows = await sql`
    SELECT DISTINCT ON (buyer_id) buyer_id, outcome, at FROM hub_buyer_calls
    WHERE buyer_id = ANY(${keys.map(callId)}) ORDER BY buyer_id, at DESC`.catch(() => []);
  for (const r of rows) out.set(String(r.buyer_id).slice("dialer:".length), { at: Number(r.at), outcome: String(r.outcome) });
  return out;
}

/** Dashboard activity per GHL contact (our last outbound call counts as "last called"). */
async function activityOf(contactIds: string[]): Promise<Record<string, Activity>> {
  if (!contactIds.length) return {};
  const all = (await kvGet<Record<string, Activity>>(ACTIVITY_KEY).catch(() => null)) ?? {};
  return Object.fromEntries(contactIds.filter((id) => all[id]).map((id) => [id, all[id]]));
}

/** Fill lastCalledAt / lastOutcome from our log and the Dashboard's activity. */
async function withHistory(cs: DialContact[]): Promise<DialContact[]> {
  const [last, act] = await Promise.all([lastCalls(cs.map((c) => c.key)), activityOf(cs.map((c) => c.contactId).filter((x): x is string => !!x))]);
  return cs.map((c) => {
    const l = last.get(c.key);
    const a = c.contactId ? act[c.contactId] : undefined;
    const ghlCall = a?.lastOut?.kind === "call" ? a.lastOut.at : null;
    const at = Math.max(l?.at ?? 0, ghlCall ?? 0, c.lastCalledAt ?? 0) || null;
    return { ...c, lastCalledAt: at, lastOutcome: c.lastOutcome ?? l?.outcome ?? null };
  });
}

export async function listContacts(id: string): Promise<DialContact[] | null> {
  const rows = await listRows(id);
  if (!rows) return null;
  return withHistory(rows.map((r, i) => rowContact(id, r, i)));
}

// ---- pipeline (the board's GHL mirror)

type MirrorRow = { contact_id: string; opp: { stageId?: string; status?: string; contactName?: string | null; phone?: string | null; email?: string | null; tags?: string[] } | null; contact: (GhlContact & { address1?: string | null; postalCode?: string | null }) | null };

export async function pipelineSource(board: BoardKey): Promise<{ stages: { id: string; name: string }[]; contacts: DialContact[] }> {
  const p = ghlConfig() ? await buyersPipeline(board).catch(() => null) : null;
  const stages = p ? [...p.stages].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)).map((s) => ({ id: s.id, name: s.name })) : [];
  const names = new Map(stages.map((s) => [s.id, s.name]));
  const rows = (await sql`SELECT contact_id, opp, contact FROM ${sql.unsafe(boardOf(board).table)} WHERE opp IS NOT NULL AND opp->>'status' = 'open'`) as MirrorRow[];
  const contacts = rows.map((r): DialContact => {
    const c = r.contact;
    const o = r.opp ?? {};
    const tail = [c?.city, [c?.state, c?.postalCode].filter(Boolean).join(" ")].filter((x) => x && String(x).trim()).join(", ");
    return {
      key: `ghl:${r.contact_id}`,
      contactId: r.contact_id,
      name: o.contactName || [c?.firstName, c?.lastName].filter(Boolean).join(" ") || "No name",
      phone: normalizePhone(c?.phone ?? o.phone),
      email: c?.email ?? o.email ?? null,
      address: [c?.address1, tail].filter((x) => x && String(x).trim()).join(", ") || null,
      board,
      stage: (o.stageId && names.get(o.stageId)) || null,
      stageId: o.stageId ?? null,
      tags: cleanTags(c?.tags ?? o.tags ?? []),
      lastCalledAt: null,
      lastOutcome: null,
      dnd: !!c?.dnd,
    };
  });
  return { stages, contacts: await withHistory(contacts) };
}

// ---- GHL tags and tag search

let tagCache: { at: number; tags: string[] } | null = null;
/** The location's tags for the pickers; cached 10 minutes. */
export async function cachedTags(): Promise<string[]> {
  if (tagCache && Date.now() - tagCache.at < 10 * 60_000) return tagCache.tags;
  const tags = await locationTags();
  tagCache = { at: Date.now(), tags };
  return tags;
}

type SearchContact = GhlContact & { address1?: string | null; address?: string | null; postalCode?: string | null };

const PAGE = 100;
/** GHL contacts matching a tag rule, newest first, at most MAX_SEARCH (one request per 100). */
export async function searchByTags(rule: TagRule, cap = MAX_SEARCH): Promise<{ contacts: DialContact[]; total: number; capped: boolean }> {
  const cfg = ghlConfig()!;
  const filters = tagSearchFilters(rule);
  const found: SearchContact[] = [];
  let total = 0;
  for (let page = 1; found.length < cap && page <= Math.ceil(cap / PAGE); page++) {
    const res = await ghl<{ contacts?: SearchContact[]; total?: number }>("/contacts/search", {
      method: "POST",
      body: { locationId: cfg.locationId, page, pageLimit: PAGE, filters, sort: [{ field: "dateAdded", direction: "desc" }] },
    });
    const batch = res.contacts ?? [];
    total = res.total ?? total;
    found.push(...batch);
    if (batch.length < PAGE) break;
  }
  const contacts = found.slice(0, cap).map((c): DialContact => {
    const tail = [c.city, [c.state, c.postalCode].filter(Boolean).join(" ")].filter((x) => x && String(x).trim()).join(", ");
    return {
      key: `ghl:${c.id}`,
      contactId: c.id,
      name: c.contactName || c.name || [c.firstName, c.lastName].filter(Boolean).join(" ") || c.companyName || "No name",
      phone: normalizePhone(c.phone),
      email: c.email ?? null,
      address: [c.address1 ?? c.address, tail].filter((x) => x && String(x).trim()).join(", ") || null,
      board: null,
      stage: null,
      tags: cleanTags(c.tags ?? []),
      lastCalledAt: null,
      lastOutcome: null,
      dnd: !!c.dnd,
    };
  });
  return { contacts: await withHistory(contacts), total: Math.max(total, found.length), capped: total > cap };
}

export async function smartLists(): Promise<SmartList[]> {
  return (await kvGet<SmartList[]>(KV.smart).catch(() => null)) ?? [];
}
export async function saveSmartLists(lists: SmartList[]) {
  await kvSet(KV.smart, lists);
}

// ---- positions

type Positions = Record<string, { done: string[]; at: number }>;
export async function loadPosition(key: string): Promise<string[]> {
  return (await kvGet<Positions>(KV.positions).catch(() => null))?.[key]?.done ?? [];
}
/** Remember who's done in this source; the 100 most recently used sources are kept. */
export async function savePosition(key: string, done: string[]) {
  const all = (await kvGet<Positions>(KV.positions).catch(() => null)) ?? {};
  if (done.length) all[key] = { done: done.slice(-MAX_LIST_ROWS), at: Date.now() };
  else delete all[key];
  const keep = Object.entries(all)
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, 100);
  await kvSet(KV.positions, Object.fromEntries(keep));
}

// ---- recording an outcome

export type OutcomeWrite = {
  key: string;
  contactId: string | null;
  listId: string | null;
  row: number | null;
  outcome: Outcome;
  plan: { add: string[]; remove: string[]; dnd: boolean; skip: boolean };
  note: string;
  by: string;
};

/**
 * One call's result: GHL contact made for an uploaded row when needed, tags swapped, note added, DND on for
 * "Do not call"; then the call is logged here and the Dashboard's activity bumped. Returns the contact id.
 */
export async function recordOutcome(w: OutcomeWrite): Promise<{ contactId: string | null }> {
  const cfg = ghlConfig();
  let cid = w.contactId;
  let created = false;
  if (cfg && !cid && w.listId && w.row != null) {
    const row = (await listRows(w.listId))?.[w.row];
    if (!row) throw new Error("That list row is gone");
    const res = await ghl<{ contact: { id: string } }>("/contacts/upsert", { method: "POST", body: upsertPayload(row, cfg.locationId) });
    cid = res.contact.id;
    created = true;
  }
  if (cfg && cid) {
    await addTags(cid, created ? uploadTags(w.plan.add) : w.plan.add);
    if (w.plan.remove.length) await removeTags(cid, w.plan.remove);
    if (w.plan.dnd) await ghl(`/contacts/${cid}`, { method: "PUT", body: { dnd: true } });
    const text = [`Call: ${w.outcome.label} (${w.by}, Highlander Dialer)`, w.note.trim()].filter(Boolean).join("\n");
    await addContactNote(cid, text);
  }
  if (w.listId && w.row != null && (cid !== w.contactId || w.plan.skip)) await patchRow(w.listId, w.row, { ...(cid ? { contactId: cid } : {}), ...(w.plan.skip ? { dnc: true } : {}) });
  const at = Date.now();
  await sql`INSERT INTO hub_buyer_calls (id, buyer_id, contact_id, outcome, phone_status, note, by_name, at)
    VALUES (${crypto.randomUUID()}, ${callId(w.key)}, ${cid}, ${w.outcome.id}, ${null}, ${w.note.trim() || null}, ${w.by}, ${at})`;
  if (cid) {
    const cur = (await kvGet<Record<string, Activity>>(ACTIVITY_KEY).catch(() => null))?.[cid];
    await sql`
      INSERT INTO hub_kv (key, value, updated_at) VALUES (${ACTIVITY_KEY}, ${JSON.stringify({ [cid]: bumpActivity(cur, at) })}::jsonb, now())
      ON CONFLICT (key) DO UPDATE SET value = hub_kv.value || EXCLUDED.value, updated_at = now()`;
  }
  return { contactId: cid };
}
