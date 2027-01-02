// Copied from the THC admin's src/lib/dispo-inbox.ts: the Inbox rows, GHL threads only.
import { ensureSchema, kvGet, sql } from "./db";
import { classify, type Sentiment } from "./sentiment";
import { delivery, ghlConfig, ghlContactUrl, locationUsers, type GhlText } from "./ghl";
import { inboxSources } from "./ghl-inbox";

/** One text in a thread, as the chat screens draw it. */
export type ChatMessage = GhlText;

/** One Inbox thread (THC defined this in app/admin/buyers/buyers-view.tsx). */
export type BuyerRow = {
  id: string;
  source: "ghl";
  /** The contact in GHL. */
  url: string;
  name: string;
  phone: string | null;
  email: string | null;
  tags: string[];
  /** Target cities/states, lowercase. */
  areas: string[];
  owners: string[];
  dealsCount: number;
  /** Do not disturb is on for this contact in GHL. */
  dnd: boolean;
  /** Whole conversation, oldest first; out = we sent it. `media` are picture links. */
  messages: ChatMessage[];
  /** Their latest text. */
  at: number;
  /** Latest text either way. */
  lastAt: number;
  /** Their texts since the team last opened it. */
  unread: number;
  readAt: number;
  starred: boolean;
  auto: Sentiment;
  label: Sentiment | null;
  handled: boolean;
};

/** Campaign texts come through with HTML line breaks and entities. */
export const cleanSms = (s: string) =>
  s
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;|\u00a0/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .trim();

export async function loadInbox() {
  await ensureSchema();

  const sources = await inboxSources();
  const on = ghlConfig() ? ["ghl"] : [];
  const [buyers, replies, marks, status, users, ghlStatus] = await Promise.all([
    sql`SELECT id, name, phone, email, last_in, tags, areas, owners, deals_count, source, dnd FROM hub_buyers WHERE kind = 'buyer' AND source = ANY(${on})`,
    sql`SELECT activity_id, buyer_id, body, at, outgoing, status, media, line FROM hub_buyer_replies ORDER BY at`,
    sql`SELECT buyer_id, label, handled, read_at, starred, name FROM hub_buyer_marks`,
    kvGet<number>("ghl_inbox_synced"),
    ghlConfig() ? locationUsers().catch(() => []) : Promise.resolve([]),
    kvGet<{ at: number; ok: boolean; error?: string }>("ghl_inbox_status"),
  ]);
  const byBuyer = new Map<string, BuyerRow["messages"]>();
  for (const r of replies) {
    const list = byBuyer.get(r.buyer_id) ?? [];
    list.push({ id: r.activity_id, body: cleanSms(r.body), at: Number(r.at), out: r.outgoing, status: delivery(r.status), media: (r.media as string[]) ?? [], via: (r.line as string | null) ?? null });
    byBuyer.set(r.buyer_id, list);
  }
  const userName = new Map(users.map((u) => [u.id, u.name]));
  const mark = new Map(marks.map((m) => [m.buyer_id as string, m]));

  const rows: BuyerRow[] = buyers
    .filter((b) => byBuyer.get(b.id)?.some((m) => !m.out))
    .map((b) => {
      const msgs = byBuyer.get(b.id)!;
      const theirs = msgs.filter((m) => !m.out);
      const latest = theirs[theirs.length - 1];
      // Read only what they sent. STOP sticks even if they text again later.
      const auto: Sentiment = theirs.some((m) => classify(m.body) === "optout") ? "optout" : classify(latest.body);
      const m = mark.get(b.id);
      // Read = opened since their last text. Older "handled" checks count as read.
      const readAt = m?.read_at != null ? Number(m.read_at) : m?.handled ? Infinity : 0;
      return {
        id: b.id,
        source: "ghl" as const,
        url: ghlContactUrl(b.id.slice(4)),
        name: (m?.name as string | null) || b.name,
        phone: b.phone,
        tags: (b.tags as string[]) ?? [],
        areas: (b.areas as string[]) ?? [],
        email: b.email,
        owners: ((b.owners as string[]) ?? []).map((id) => userName.get(id)).filter((n): n is string => !!n),
        dealsCount: b.deals_count ?? 0,
        dnd: !!b.dnd,
        lastAt: msgs[msgs.length - 1].at,
        unread: theirs.filter((x) => x.at > readAt).length,
        readAt: Number.isFinite(readAt) ? readAt : latest.at,
        starred: m?.starred ?? false,
        messages: msgs,
        at: latest.at,
        auto,
        label: (m?.label as Sentiment | null) ?? null,
        handled: m?.handled ?? false,
      };
    })
    .sort((a, b) => b.at - a.at);

  return {
    rows,
    sources,
    ghlConnected: !!ghlConfig(),
    ghlError: ghlStatus && !ghlStatus.ok ? (ghlStatus.error ?? "GHL sync failed") : null,
    syncedAt: status ?? 0,
    syncOk: ghlStatus?.ok ?? true,
    users,
  };
}
