import { ensureSchema, kvGet, kvSet, sql } from "./db";
import { forget, swr } from "./swr";
import { createCustomField, customFields, ghl, ghlConfig, upsertContact, type GhlContact, type GhlField } from "./ghl";
import type { DirectoryBuyer } from "./buyer-directory";
import { BUY_BOX_FIELDS, buildRecords, type MirrorContact, type MirrorOpp, type MirrorRow } from "./buyer-records";
import { pool } from "./pool";
import { BOARDS, boardOf, pickPipeline, type BoardKey, type PipelineNames } from "./boards";

/** The board's local-copy table name, for SQL (a fixed name from BOARDS, never user input). */
const tbl = (board: BoardKey) => sql.unsafe(boardOf(board).table);

/**
 * Copied from the THC admin's src/lib/ghl-buyers.ts; one local copy per board (lib/hub/boards.ts).
 * The local copy of every contact on a board's GHL pipeline: the one record List View and Pipeline both show.
 * Kept current three ways: every Control Center edit writes to GHL and then refreshes the contact here
 * (refreshGhlBuyers); every board load copies the pipeline cards in (mirrorOpps); and a background pass
 * re-reads contacts older than two hours, which picks up edits made inside GHL itself (syncGhlBuyers).
 */

export type OppStatus = "open" | "won" | "lost" | "abandoned";
export type RawPipeline = { id: string; name: string; stages: { id: string; name: string; position?: number }[] };
export type RawOpp = {
  id: string;
  name?: string;
  pipelineStageId: string;
  status: OppStatus;
  monetaryValue?: number | null;
  assignedTo?: string | null;
  contactId: string;
  contact?: GhlContact;
  updatedAt?: string;
  createdAt?: string;
  lastStageChangeAt?: string;
  source?: string | null;
};

const CONTACT_FRESH_MS = 2 * 3_600_000;
const OPPS_FRESH_MS = 3 * 60_000;

/** kv `board_pipelines`: GHL pipeline names set in Settings, replacing the defaults in boards.ts. */
export async function pipelineNames(): Promise<PipelineNames> {
  return (await kvGet<PipelineNames>("board_pipelines").catch(() => null)) ?? {};
}

/**
 * The board's pipeline, by name (lib/hub/boards.ts, or its kv `board_pipelines` override); null when GHL
 * has no such pipeline. GHL's pipeline list is cached (and saved, so new server instances skip the call):
 * stages rarely change.
 */
export async function buyersPipeline(board: BoardKey = "buyers"): Promise<RawPipeline | null> {
  const cfg = ghlConfig()!;
  const [{ value: pipelines }, names] = await Promise.all([
    swr(
      "pipelines",
      5 * 60_000,
      30 * 60_000,
      async () => (await ghl<{ pipelines: RawPipeline[] }>(`/opportunities/pipelines?locationId=${cfg.locationId}`)).pipelines,
      { persistMs: 24 * 3600_000 },
    ),
    pipelineNames(),
  ]);
  return pickPipeline(pipelines, board, names);
}

/** Every card in the Buyers pipeline (all statuses), with the contact basics GHL embeds. */
export async function fetchBuyerOpps(board: BoardKey = "buyers"): Promise<{ pipeline: RawPipeline | null; raw: RawOpp[]; complete: boolean }> {
  const cfg = ghlConfig()!;
  const p = await buyersPipeline(board);
  if (!p) return { pipeline: null, raw: [], complete: false };
  const raw: RawOpp[] = [];
  let after: { startAfter?: string; startAfterId?: string } = {};
  let complete = false;
  for (let page = 0; page < 30; page++) {
    const qs = new URLSearchParams({ location_id: cfg.locationId, pipeline_id: p.id, limit: "100", status: "all", ...after });
    const res = await ghl<{ opportunities: RawOpp[]; meta?: { startAfter?: number; startAfterId?: string } }>(`/opportunities/search?${qs}`);
    raw.push(...res.opportunities);
    if (res.opportunities.length < 100) {
      complete = true;
      break;
    }
    // A full page with no cursor: stop, but don't treat the list as complete (that would drop cards).
    if (!res.meta?.startAfterId) break;
    after = { startAfter: String(res.meta.startAfter), startAfterId: res.meta.startAfterId };
  }
  return { pipeline: p, raw, complete };
}

const time = (v?: string | null) => (v ? new Date(v).getTime() || 0 : 0);

/**
 * The board's cards for page loads: the last GHL fetch (kept in memory, refreshed in the background once
 * 30s old, so pages don't wait on paging through GHL every time), with stage / status changes saved here
 * since that fetch laid on top so a card someone just moved shows where it went.
 */
/** New server instances show the last saved board (up to 6h old) at once and refresh it behind the page. */
const SAVED = { persistMs: 6 * 3600_000 };

export async function boardOpps(board: BoardKey = "buyers"): Promise<{ pipeline: RawPipeline | null; raw: RawOpp[]; complete: boolean }> {
  const load = async () => {
    const res = await fetchBuyerOpps(board);
    // Same records List View shows: copy the cards in first.
    if (res.pipeline) await mirrorOpps(res.raw, res.complete, board).catch((e) => console.error("mirrorOpps", e));
    return res;
  };
  const { at, value } = await swr(`opps:${board}`, 30_000, 15 * 60_000, load, SAVED);
  const changed = (await sql`SELECT opp FROM ${tbl(board)} WHERE updated_at > ${at} AND opp IS NOT NULL`.catch(() => [])) as {
    opp: { id?: string; stageId?: string; status?: OppStatus; tags?: string[] };
  }[];
  if (!changed.length) return value;
  const patch = new Map(changed.filter((r) => r.opp?.id).map((r) => [r.opp.id!, r.opp]));
  // A card made here since that fetch (new lead, placed contact): fetch the board fresh this once.
  const known = new Set(value.raw.map((o) => o.id));
  if ([...patch.keys()].some((id) => !known.has(id))) {
    forget(`opps:${board}`);
    return (await swr(`opps:${board}`, 30_000, 15 * 60_000, load, SAVED)).value;
  }
  return {
    ...value,
    raw: value.raw.map((o) => {
      const p = patch.get(o.id);
      if (!p) return o;
      // Tags edited here (e.g. "hot") show straight away, before GHL's search catches up.
      const contact = p.tags && o.contact ? { ...o.contact, tags: p.tags } : o.contact;
      return { ...o, pipelineStageId: p.stageId ?? o.pipelineStageId, status: p.status ?? o.status, contact };
    }),
  };
}

/** A contact's one card: the open one, else the latest. */
function oneCardEach(raw: RawOpp[]): Map<string, RawOpp> {
  const best = new Map<string, RawOpp>();
  for (const o of raw) {
    const cur = best.get(o.contactId);
    const open = o.status === "open";
    const curOpen = cur?.status === "open";
    if (!cur || (open && !curOpen) || (open === curOpen && time(o.updatedAt) > time(cur.updatedAt))) best.set(o.contactId, o);
  }
  return best;
}

const toMirrorOpp = (o: RawOpp): MirrorOpp => {
  const c = o.contact ?? ({} as GhlContact);
  return {
    id: o.id,
    name: o.name ?? null,
    stageId: o.pipelineStageId,
    status: o.status,
    contactName: c.name || [c.firstName, c.lastName].filter(Boolean).join(" ") || null,
    company: c.companyName ?? null,
    phone: c.phone ?? null,
    email: c.email ?? null,
    tags: c.tags ?? [],
    createdAt: time(o.createdAt),
  };
};

/** Copy the pipeline's cards in. With the full list, contacts no longer on the pipeline lose their card here too. */
export async function mirrorOpps(raw: RawOpp[], complete: boolean, board: BoardKey = "buyers") {
  const t = tbl(board);
  await ensureSchema();
  const cards = [...oneCardEach(raw).values()].map((o) => ({ contactId: o.contactId, opp: toMirrorOpp(o) }));
  const now = Date.now();
  if (cards.length) {
    await sql`
      INSERT INTO ${t} (contact_id, opp, updated_at)
      SELECT x->>'contactId', x->'opp', ${now} FROM jsonb_array_elements(${JSON.stringify(cards)}::jsonb) x
      ON CONFLICT (contact_id) DO UPDATE SET opp = EXCLUDED.opp, updated_at = EXCLUDED.updated_at`;
  }
  if (complete) {
    const ids = cards.map((c) => c.contactId);
    // Skip rows changed in the last 2 minutes: GHL's search can lag a card the Control Center just made.
    await sql`UPDATE ${t} SET opp = NULL, updated_at = ${now}
      WHERE opp IS NOT NULL AND NOT (contact_id = ANY(${ids})) AND updated_at < ${now - 120_000}`;
    await kvSet(boardOf(board).syncKey, now);
  }
}

async function fetchContact(contactId: string): Promise<MirrorContact | null> {
  const res = await ghl<{ contact: MirrorContact }>(`/contacts/${contactId}`).catch((e) => {
    if (e instanceof Error && /404|not found/i.test(e.message)) return null;
    throw e;
  });
  return res?.contact ?? null;
}

/** Re-read whole contacts (custom fields included). */
async function refreshContacts(ids: string[], board: BoardKey = "buyers") {
  const t = tbl(board);
  await pool(ids, 3, async (id) => {
    const contact = await fetchContact(id).catch(() => undefined);
    if (contact === undefined) return;
    const now = Date.now();
    // null = deleted in GHL: forget the old copy.
    await sql`
      INSERT INTO ${t} (contact_id, contact, contact_at, updated_at) VALUES (${id}, ${contact ? JSON.stringify(contact) : null}::jsonb, ${now}, ${now})
      ON CONFLICT (contact_id) DO UPDATE SET contact = EXCLUDED.contact, contact_at = EXCLUDED.contact_at, updated_at = EXCLUDED.updated_at`;
  });
}

/** The Control Center just put a contact's card in a stage: record it now (GHL's search lags behind writes). */
export async function setMirrorCard(contactId: string, card: { id: string; stageId: string }, board: BoardKey = "buyers") {
  await ensureSchema();
  const t = tbl(board);
  const now = Date.now();
  const opp: MirrorOpp = { id: card.id, name: null, stageId: card.stageId, status: "open", contactName: null, company: null, phone: null, email: null, tags: [], createdAt: now };
  await sql`
    INSERT INTO ${t} (contact_id, opp, updated_at) VALUES (${contactId}, ${JSON.stringify(opp)}::jsonb, ${now})
    ON CONFLICT (contact_id) DO UPDATE SET
      opp = CASE WHEN ${t}.opp IS NULL THEN EXCLUDED.opp
                 ELSE ${t}.opp || jsonb_build_object('id', ${card.id}::text, 'stageId', ${card.stageId}::text, 'status', 'open') END,
      updated_at = EXCLUDED.updated_at`;
}

/** A card left this board (moved to another pipeline): take it off the board's copy now. */
export async function dropMirrorOpp(oppId: string, board: BoardKey) {
  if (!oppId) return;
  await ensureSchema();
  await sql`UPDATE ${tbl(board)} SET opp = NULL, updated_at = ${Date.now()} WHERE opp->>'id' = ${oppId}`;
}

/** A card's stage or status changed from the Control Center: record it now (GHL's search lags behind writes). */
export async function patchMirrorOpp(oppId: string, patch: { stageId?: string; status?: string; name?: string }, board: BoardKey = "buyers") {
  if (!oppId) return;
  await ensureSchema();
  await sql`UPDATE ${tbl(board)} SET opp = opp || ${JSON.stringify(patch)}::jsonb, updated_at = ${Date.now()} WHERE opp->>'id' = ${oppId}`;
}

/**
 * A contact's tags changed here: put the new list on their cards on every board (tags belong to the contact),
 * so the boards and the Dashboard's Hot tab show it before the next GHL fetch.
 */
export async function patchMirrorContactTags(contactId: string, tags: string[]) {
  if (!contactId) return;
  await ensureSchema();
  const now = Date.now();
  for (const b of BOARDS) {
    await sql`UPDATE ${tbl(b.key)} SET opp = opp || ${JSON.stringify({ tags })}::jsonb, updated_at = ${now}
      WHERE contact_id = ${contactId} AND opp IS NOT NULL`;
  }
}

/**
 * After a Control Center change to these contacts: re-read each contact from GHL so List View and
 * Pipeline show the change straight away. A card is only filled in when the copy has none (GHL's search
 * lags, so it never overwrites or erases one; stage changes are recorded with setMirrorCard/patchMirrorOpp,
 * and the board's full card list settles the rest). Never throws: the edit itself already worked.
 */
export async function refreshGhlBuyers(contactIds: string[], board: BoardKey = "buyers") {
  const ids = [...new Set(contactIds.filter(Boolean))];
  if (!ids.length || !ghlConfig()) return;
  try {
    await ensureSchema();
    const cfg = ghlConfig()!;
    const p = await buyersPipeline(board);
    const t = tbl(board);
    await pool(ids, 4, async (id) => {
      const [contact, opps] = await Promise.all([
        fetchContact(id),
        p
          ? ghl<{ opportunities: RawOpp[] }>(
              `/opportunities/search?${new URLSearchParams({ location_id: cfg.locationId, pipeline_id: p.id, contact_id: id, limit: "20", status: "all" })}`,
            ).then((r) => r.opportunities, () => [] as RawOpp[])
          : Promise.resolve([] as RawOpp[]),
      ]);
      const card = oneCardEach(opps).get(id);
      const opp = card ? toMirrorOpp({ ...card, contact: card.contact ?? (contact as GhlContact | null) ?? undefined }) : null;
      const now = Date.now();
      await sql`
        INSERT INTO ${t} (contact_id, opp, contact, contact_at, updated_at)
        VALUES (${id}, ${opp ? JSON.stringify(opp) : null}::jsonb, ${contact ? JSON.stringify(contact) : null}::jsonb, ${now}, ${now})
        ON CONFLICT (contact_id) DO UPDATE SET opp = COALESCE(${t}.opp, EXCLUDED.opp), contact = COALESCE(EXCLUDED.contact, ${t}.contact),
          contact_at = EXCLUDED.contact_at, updated_at = EXCLUDED.updated_at`;
    }).catch(() => {});
  } catch (e) {
    console.error("refreshGhlBuyers failed", e);
  }
}

/** The contact behind a pipeline card, from the local copy. */
export async function contactOfOpp(oppId: string, board: BoardKey = "buyers"): Promise<string | null> {
  await ensureSchema();
  const [r] = await sql`SELECT contact_id FROM ${tbl(board)} WHERE opp->>'id' = ${oppId}`;
  return (r?.contact_id as string) ?? null;
}

/**
 * Background upkeep (cron + Buyers page loads): copy the pipeline cards in every few minutes, then
 * re-read up to `max` contacts that are new or older than two hours.
 */
export async function syncGhlBuyers(max = 60, force = false, board: BoardKey = "buyers") {
  if (!ghlConfig()) return;
  await ensureSchema();
  const at = (await kvGet<number>(boardOf(board).syncKey)) ?? 0;
  if (force || Date.now() - at > OPPS_FRESH_MS) {
    const { pipeline, raw, complete } = await fetchBuyerOpps(board);
    // No pipeline for this board in GHL: nothing to copy, and nothing to drop.
    if (pipeline) await mirrorOpps(raw, complete, board);
  }
  const stale = await sql`
    SELECT contact_id FROM ${tbl(board)}
    WHERE opp IS NOT NULL AND (contact_at IS NULL OR contact_at < ${Date.now() - CONTACT_FRESH_MS})
    ORDER BY contact_at NULLS FIRST LIMIT ${max}`;
  await refreshContacts(stale.map((r) => r.contact_id as string), board);
}

let fieldsCache: { at: number; fields: GhlField[] } | null = null;
async function fieldList(): Promise<GhlField[]> {
  if (fieldsCache && Date.now() - fieldsCache.at < 10 * 60_000) return fieldsCache.fields;
  const fields = await customFields();
  fieldsCache = { at: Date.now(), fields };
  return fields;
}
const fieldKey = (n: string) => n.trim().toLowerCase();

/** Buy box field name → GHL field id; `create` adds any GHL doesn't have yet. */
export async function buyBoxFieldIds(create = false): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  // When creating, a failed field list must fail the save: an empty list would make every field again.
  const have = create ? await fieldList() : await fieldList().catch(() => [] as GhlField[]);
  for (const name of BUY_BOX_FIELDS) {
    let f = have.find((x) => fieldKey(x.name) === fieldKey(name));
    if (!f && create) {
      f = await createCustomField(name);
      fieldsCache = null;
    }
    if (f) ids.set(name, f.id);
  }
  return ids;
}

const vipCache = new Map<BoardKey, { at: number; id: string | null }>();
async function vipStage(board: BoardKey = "buyers"): Promise<string | null> {
  const hit = vipCache.get(board);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.id;
  const p = await buyersPipeline(board).catch(() => null);
  const id = p?.stages.find((s) => /vip/i.test(s.name))?.id ?? null;
  vipCache.set(board, { at: Date.now(), id });
  return id;
}

/** Everyone on the board for List View: its GHL cards with their contacts. */
export async function loadBuyerRecords(board: BoardKey = "buyers"): Promise<{ buyers: DirectoryBuyer[]; syncedAt: number }> {
  await ensureSchema();
  const [rows, syncedAt] = await Promise.all([
    sql`SELECT contact_id, opp, contact FROM ${tbl(board)} WHERE opp IS NOT NULL`,
    kvGet<number>(boardOf(board).syncKey),
  ]);
  if (!ghlConfig()) return { buyers: [], syncedAt: syncedAt ?? 0 };
  const [ids, vip] = await Promise.all([buyBoxFieldIds(), vipStage(board)]);
  const mirror: MirrorRow[] = rows.map((r) => ({
    contactId: r.contact_id as string,
    opp: (r.opp as MirrorOpp | null) ?? null,
    contact: (r.contact as MirrorContact | null) ?? null,
  }));
  const buyers = buildRecords(mirror, ids, vip, knownCounties());
  // Every record is GHL-only ("g:<contactId>"): their notes, contact name and deals saved in the admin.
  const local = buyers.map((b) => b.id);
  if (local.length) {
    const [profiles, deals] = await Promise.all([
      sql`SELECT buyer_id, contact, notes FROM hub_buyer_profiles WHERE buyer_id = ANY(${local})`,
      sql`SELECT id, buyer_id, address, to_char(closed_on, 'YYYY-MM-DD') AS closed_on FROM hub_buyer_deals WHERE buyer_id = ANY(${local}) ORDER BY closed_on DESC NULLS LAST`,
    ]);
    for (const b of buyers) {
      const p = profiles.find((x) => x.buyer_id === b.id);
      if (p) Object.assign(b, { contact: p.contact ?? null, notes: p.notes ?? "" });
      b.deals = deals.filter((d) => d.buyer_id === b.id).map((d) => ({ id: d.id, address: d.address, closedOn: d.closed_on }));
    }
  }
  return { buyers, syncedAt: syncedAt ?? 0 };
}

const AZ_COUNTIES = ["Apache", "Cochise", "Coconino", "Gila", "Graham", "Greenlee", "La Paz", "Maricopa", "Mohave", "Navajo", "Pima", "Pinal", "Santa Cruz", "Yavapai", "Yuma"];
/** County names (no "County"), so "Pinal" in a Buying areas field reads as a county, not a city. */
const knownCounties = () => new Set(AZ_COUNTIES.map((c) => c.toLowerCase()));

/** A record's GHL contact, creating it when it isn't in GHL yet. */
export async function ensureGhlContact(b: Pick<DirectoryBuyer, "id" | "contactId" | "name" | "phone" | "email" | "company">): Promise<string> {
  if (b.contactId) return b.contactId;
  if (!b.phone && !b.email) throw new Error("Add a phone or email first: GHL needs one to make the contact");
  return upsertContact({ name: b.name, phone: b.phone, email: b.email, company: b.company });
}

/** Whether a contact has a Buyers card in the local copy, and which stage it's in. */
export async function cardOf(contactId: string, board: BoardKey = "buyers"): Promise<{ id: string; stageId: string } | null> {
  await ensureSchema();
  const [r] = await sql`SELECT opp->>'id' AS id, opp->>'stageId' AS stage FROM ${tbl(board)} WHERE contact_id = ${contactId} AND opp IS NOT NULL`;
  return r ? { id: r.id as string, stageId: r.stage as string } : null;
}

/** Stages for a first card and for leaving VIP: the stage named `stageName`, else Active, else the first non-VIP. */
export async function homeStage(stageName: string | null, board: BoardKey = "buyers"): Promise<{ vip: string | null; home: string | null }> {
  const p = await buyersPipeline(board);
  const stages = p ? [...p.stages].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)) : [];
  const vip = stages.find((x) => /vip/i.test(x.name))?.id ?? null;
  const named = stageName ? stages.find((x) => x.name.trim().toLowerCase() === stageName.trim().toLowerCase()) : undefined;
  const home = (named ?? stages.find((x) => /active/i.test(x.name)) ?? stages.find((x) => x.id !== vip))?.id ?? null;
  return { vip, home };
}

/** One record, by its List View id ("g:<contactId>"). */
export async function buyerRecord(id: string, board: BoardKey = "buyers"): Promise<DirectoryBuyer | null> {
  const { buyers } = await loadBuyerRecords(board);
  return buyers.find((b) => b.id === id) ?? null;
}
