// Copied from the THC admin's src/lib/ghl-inbox.ts: mirrors the fastlead GHL text conversations into hub_buyers / hub_buyer_replies.
import { kvGet, kvSet, sql } from "./db";
import { cleanTags, contactName, getContact, ghl, ghlConfig, ourNumber } from "./ghl";
import { mergeActivity, summarize, type Activity } from "./speed-to-lead";

/** Which sources the inbox monitors (GHL only in Highlander). */
export type InboxSources = { ghl: boolean };
export const inboxSources = async (): Promise<InboxSources> => ({ ghl: true });

type Conv = {
  id: string;
  contactId: string;
  fullName?: string | null;
  contactName?: string | null;
  phone?: string | null;
  email?: string | null;
  tags?: string[] | null;
  lastMessageDate?: number | null;
  unreadCount?: number | null;
};
type Msg = {
  id: string;
  direction?: string;
  messageType?: string;
  body?: string | null;
  dateAdded?: string;
  status?: string | null;
  attachments?: string[] | null;
  /** Our number and theirs, when GHL includes them. */
  from?: string;
  to?: string;
};

const BACKFILL_MS = 30 * 86_400_000;
const STALE_MS = 2 * 60_000;
/** Default time a run may spend fetching threads (one call each). A text blast can touch hundreds of
 * conversations at once, so a fixed count per run fell weeks behind; the cron passes a longer budget. */
const RUN_BUDGET_MS = 45_000;
/** Threads fetched at once (GHL allows 100 requests / 10s per location). */
const PARALLEL = 4;
/** Texts only; Instagram/Facebook/email live elsewhere. */
const TEXT_TYPES = new Set(["TYPE_SMS", "TYPE_WHATSAPP"]);

export const ghlRowId = (contactId: string) => `ghl:${contactId}`;

export async function ghlInboxStale() {
  return Date.now() - ((await kvGet<number>("ghl_inbox_synced")) ?? 0) > STALE_MS;
}

/**
 * Mirror GHL text conversations into the hub_buyers / hub_buyer_replies tables, under ids "ghl:<contactId>". Walks conversations changed since the watermark, oldest first,
 * so a run that runs out of time resumes where it stopped.
 */
export async function syncGhlInbox(budgetMs = RUN_BUDGET_MS): Promise<{ synced: number; error?: string }> {
  const started = Date.now();
  const cfg = ghlConfig();
  // Buyers come from GHL only now, so the old on/off switch no longer stops the sync.
  if (!cfg) return { synced: 0 };
  await kvSet("ghl_inbox_synced", Date.now());
  const since = (await kvGet<number>("ghl_inbox_watermark")) ?? Date.now() - BACKFILL_MS;
  try {
    const changed: Conv[] = [];
    const seen: Conv[] = [];
    let cursor: number | null = null;
    for (let page = 0; page < 20; page++) {
      const qs = new URLSearchParams({ locationId: cfg.locationId, limit: "100", sort: "desc", sortBy: "last_message_date" });
      if (cursor) qs.set("startAfterDate", String(cursor));
      const rows = (await ghl<{ conversations?: Conv[] }>(`/conversations/search?${qs}`)).conversations ?? [];
      seen.push(...rows);
      const fresh = rows.filter((r) => (r.lastMessageDate ?? 0) > since);
      changed.push(...fresh);
      if (fresh.length < rows.length || rows.length < 100) break;
      cursor = rows[rows.length - 1].lastMessageDate ?? null;
      if (!cursor) break;
    }
    const batch = changed.reverse();
    let synced = 0;
    // What this run saw, without any message text: how many threads, how many had their texts stored,
    // and the message types/directions GHL returned (to tell "no buyer replies yet" from a format change).
    const seenTypes: Record<string, number> = {};
    const activity: Record<string, Activity> = {};
    let stored = 0;
    for (let i = 0; i < batch.length && Date.now() - started < budgetMs; i += PARALLEL) {
      const group = batch.slice(i, i + PARALLEL);
      const counts = await Promise.all(group.map((c) => syncThread(c, seenTypes, activity)));
      stored += counts.filter((n) => n > 0).length;
      synced += group.length;
      await raiseWatermark(Math.max(since, ...group.map((c) => c.lastMessageDate ?? 0)));
    }
    await mirrorContacts(seen);
    await saveActivity(activity).catch((e) => console.error("saveActivity", e));
    await kvSet("ghl_inbox_status", { at: Date.now(), ok: true, changed: changed.length, fetched: synced, stored, types: seenTypes });
    return { synced };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    await kvSet("ghl_inbox_status", { at: Date.now(), ok: false, error });
    return { synced: 0, error };
  }
}

/** Only ever moves forward, so a page-triggered run and the cron running at once can't set it back. */
async function raiseWatermark(at: number) {
  await sql`
    INSERT INTO hub_kv (key, value, updated_at) VALUES ('ghl_inbox_watermark', ${JSON.stringify(at)}::jsonb, now())
    ON CONFLICT (key) DO UPDATE SET value = to_jsonb(GREATEST((hub_kv.value #>> '{}')::numeric, (EXCLUDED.value #>> '{}')::numeric)), updated_at = now()`;
}

/**
 * The conversation list carries each contact's current name, tags and unread count, so every
 * run brings tag edits and "read in GHL" across for the most recent conversations, even when
 * no new text came in.
 */
async function mirrorContacts(convs: Conv[]) {
  if (!convs.length) return;
  const known = new Map((await sql`SELECT id, name, tags, ghl_conv FROM hub_buyers WHERE source = 'ghl'`).map((r) => [r.id as string, r]));
  const rows = convs.filter((c) => known.has(ghlRowId(c.contactId)));
  // Only write the ones that differ.
  const stale = rows.filter((c) => {
    const k = known.get(ghlRowId(c.contactId))!;
    const name = c.contactName || c.fullName || k.name;
    return k.ghl_conv !== c.id || name !== k.name || cleanTags(c.tags ?? []).join("|") !== ((k.tags as string[]) ?? []).join("|");
  });
  for (let i = 0; i < stale.length; i += 8) {
    await Promise.all(
      stale.slice(i, i + 8).map(
        (c) => sql`
          UPDATE hub_buyers SET tags = ${cleanTags(c.tags ?? [])}, ghl_conv = ${c.id},
            name = COALESCE(NULLIF(${c.contactName || c.fullName || ""}, ''), name),
            phone = COALESCE(${c.phone ?? null}, phone), email = COALESCE(${c.email ?? null}, email)
          WHERE id = ${ghlRowId(c.contactId)}`,
      ),
    );
  }
  // Opened in GHL's inbox counts as read here, up to GHL's own last text: a Telnyx text or missed call
  // after it stays unread.
  const read = rows.filter((c) => (c.unreadCount ?? 0) === 0).map((c) => ghlRowId(c.contactId));
  if (read.length)
    await sql`
      INSERT INTO hub_buyer_marks (buyer_id, read_at)
      SELECT b.id, COALESCE((SELECT MAX(r.at) FROM hub_buyer_replies r WHERE r.buyer_id = b.id AND r.activity_id LIKE 'ghl:%' AND NOT r.outgoing), b.last_in)
      FROM hub_buyers b WHERE b.id = ANY(${read}) AND b.last_in IS NOT NULL
      ON CONFLICT (buyer_id) DO UPDATE SET read_at = GREATEST(COALESCE(hub_buyer_marks.read_at, 0), EXCLUDED.read_at)`;
}

/**
 * The Dashboard's per-contact call/text facts (lib/hub/speed-to-lead.ts), kept in kv `ghl_activity`
 * (contactId → Activity). Read once, merged, written once per sync run; no extra GHL calls: they come from
 * the messages each run already fetches.
 */
export const ACTIVITY_KEY = "ghl_activity";
async function saveActivity(fresh: Record<string, Activity>) {
  const ids = Object.keys(fresh);
  if (!ids.length) return;
  const cur = (await kvGet<Record<string, Activity>>(ACTIVITY_KEY)) ?? {};
  const patch: Record<string, Activity> = {};
  for (const id of ids) patch[id] = mergeActivity(cur[id], fresh[id]);
  // Merge in SQL so a run that finished meanwhile keeps its other contacts.
  await sql`
    INSERT INTO hub_kv (key, value, updated_at) VALUES (${ACTIVITY_KEY}, ${JSON.stringify(patch)}::jsonb, now())
    ON CONFLICT (key) DO UPDATE SET value = hub_kv.value || EXCLUDED.value, updated_at = now()`;
}

/** Store one conversation's texts. Returns how many texts it holds, 0 when they never wrote in. */
async function syncThread(c: Conv, seenTypes?: Record<string, number>, activity?: Record<string, Activity>) {
  const data = await ghl<{ messages?: { messages?: Msg[] } }>(`/conversations/${c.id}/messages?limit=100`);
  for (const m of data.messages?.messages ?? []) {
    const k = `${m.messageType ?? "?"}/${m.direction ?? "?"}`;
    if (seenTypes) seenTypes[k] = (seenTypes[k] ?? 0) + 1;
  }
  // Calls and texts both ways, for the Dashboard (before the text-only filter below).
  const summary = summarize(data.messages?.messages ?? []);
  if (activity && summary) activity[c.contactId] = summary;
  const texts = (data.messages?.messages ?? []).filter(
    (m) => TEXT_TYPES.has(m.messageType ?? "") && m.dateAdded && (m.body?.trim() || m.attachments?.length),
  );
  const inbound = texts.filter((m) => m.direction === "inbound");
  if (!inbound.length) return 0;
  const at = (m: Msg) => new Date(m.dateAdded!).getTime();
  const lastIn = Math.max(...inbound.map(at));
  const lastTouch = Math.max(...texts.map(at));
  const id = ghlRowId(c.contactId);
  const tags = cleanTags(c.tags ?? []);
  await sql`
    INSERT INTO hub_buyers (id, name, phone, last_in, last_touch, thread_synced, tags, email, source, ghl_conv)
    VALUES (${id}, ${c.contactName || c.fullName || "Unknown"}, ${c.phone ?? null}, ${lastIn}, ${lastTouch}, ${lastTouch}, ${tags}, ${c.email ?? null}, 'ghl', ${c.id})
    ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, phone = EXCLUDED.phone,
      -- Never earlier than a Telnyx text or missed call already on the thread.
      last_in = GREATEST(COALESCE(hub_buyers.last_in, 0), EXCLUDED.last_in),
      last_touch = GREATEST(COALESCE(hub_buyers.last_touch, 0), EXCLUDED.last_touch), thread_synced = EXCLUDED.thread_synced, tags = EXCLUDED.tags, email = EXCLUDED.email,
      source = 'ghl', ghl_conv = EXCLUDED.ghl_conv`;
  for (const m of texts) {
    // Status moves on after the first store (pending → delivered or failed), so keep it current.
    await sql`
      INSERT INTO hub_buyer_replies (activity_id, buyer_id, body, at, outgoing, status, media, line)
      VALUES (${`ghl:${m.id}`}, ${id}, ${m.body?.trim() ?? ""}, ${at(m)}, ${m.direction !== "inbound"}, ${m.status ?? null}, ${m.attachments ?? []}, ${ourNumber(m)})
      ON CONFLICT (activity_id) DO UPDATE SET status = EXCLUDED.status, media = EXCLUDED.media, line = COALESCE(hub_buyer_replies.line, EXCLUDED.line)`;
  }
  // A text sent from here is stored at once under a placeholder id when GHL didn't return one;
  // the real copy is in now.
  await sql`DELETE FROM hub_buyer_replies WHERE buyer_id = ${id} AND activity_id LIKE 'ghl:local:%'`;
  return texts.length;
}

/**
 * Bring one open conversation fully up to date straight from GHL: its texts and delivery
 * statuses, plus the contact's current name, phone, email, tags and do-not-disturb.
 */
export async function syncGhlContact(contactId: string) {
  const id = ghlRowId(contactId);
  const [contact, [row]] = await Promise.all([getContact(contactId), sql`SELECT ghl_conv FROM hub_buyers WHERE id = ${id}`]);
  let conv = (row?.ghl_conv as string | null) ?? null;
  if (!conv) {
    const qs = new URLSearchParams({ locationId: ghlConfig()!.locationId, contactId, limit: "1" });
    conv = (await ghl<{ conversations?: Conv[] }>(`/conversations/search?${qs}`)).conversations?.[0]?.id ?? null;
  }
  const tags = cleanTags(contact.tags ?? []);
  if (conv) {
    const activity: Record<string, Activity> = {};
    await syncThread({ id: conv, contactId, contactName: contactName(contact) || null, phone: contact.phone, email: contact.email, tags }, undefined, activity);
    await saveActivity(activity).catch((e) => console.error("saveActivity", e));
  }
  await sql`UPDATE hub_buyers SET tags = ${tags}, dnd = ${!!contact.dnd} WHERE id = ${id}`;
  return { tags, dnd: !!contact.dnd, conversationId: conv };
}
