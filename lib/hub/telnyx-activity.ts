import "server-only";
import { ensureLineColumns, kvGet, sql } from "./db";
import { ACTIVITY_KEY, ghlRowId } from "./ghl-inbox";
import { addToNewLead } from "./ghl-pipeline";
import { mergeActivity, type Activity, type Kind } from "./speed-to-lead";
import { numberKey, resolveSetting, type NumberRole, type NumberSettings } from "./number-roles";
import { NUMBER_SETTINGS_KEY } from "./text-lines";
import { e164 } from "./telnyx-line";
import type { BoardKey } from "./boards";

// Texts and calls that come in on Highlander's Telnyx numbers, stored where the Inbox and the header bell
// read them: the contact's thread (hub_buyers / hub_buyer_replies, id ghl:<contactId>) plus, for calls,
// the call log (hub_buyer_calls). Which board's Inbox shows a stranger comes from the number they reached.

export const LINE_BOARD_KEY = "telnyx_line_board";

/** The board for a number's role: Sellers number → Sellers Inbox, and so on. Numbers for anyone → Sellers. */
export function boardForRole(role: NumberRole | null): BoardKey {
  return role === "buyers" || role === "investors" || role === "agents" ? role : "sellers";
}

const pretty = (p: string) => {
  const d = numberKey(p);
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : p;
};

/** Local thread id when GHL hasn't given us a contact yet. */
export const telnyxRowId = (phone: string) => `telnyx:${numberKey(phone)}`;

const threadId = (contactId: string | null, phone: string) => (contactId ? ghlRowId(contactId) : telnyxRowId(phone));

/** What we call the number they reached ("Sellers", "Buyer iMessage Number"), and its board. */
export async function lineInfo(line: string | null) {
  if (!line) return { name: "Telnyx", board: "sellers" as BoardKey };
  const saved = await kvGet<NumberSettings>(NUMBER_SETTINGS_KEY).catch(() => null);
  const s = resolveSetting("telnyx", line, saved);
  return { name: s.label && s.label !== "Telnyx" ? s.label : pretty(line), board: boardForRole(s.role) };
}

/** Puts the thread on the board's Inbox even before they have a pipeline card there. */
async function rememberBoard(contactId: string, board: BoardKey) {
  await sql`
    INSERT INTO hub_kv (key, value, updated_at) VALUES (${LINE_BOARD_KEY}, ${JSON.stringify({ [contactId]: board })}, now())
    ON CONFLICT (key) DO UPDATE SET value = hub_kv.value || EXCLUDED.value, updated_at = now()`;
}

export async function lineBoards(): Promise<Record<string, BoardKey>> {
  return (await kvGet<Record<string, BoardKey>>(LINE_BOARD_KEY).catch(() => null)) ?? {};
}

/** The Dashboard's per-contact summary (kv ghl_activity): this text or call is their latest, so "Awaiting reply" lists them. */
async function touchDashboard(contactId: string, kind: Kind, at: number) {
  const cur = (await kvGet<Record<string, Activity>>(ACTIVITY_KEY).catch(() => null))?.[contactId];
  const next = mergeActivity(cur, { calls: 0, texts: 0, firstOut: null, lastOut: null, lastIn: { at, kind }, firstIn: at });
  await sql`
    INSERT INTO hub_kv (key, value, updated_at) VALUES (${ACTIVITY_KEY}, ${JSON.stringify({ [contactId]: next })}::jsonb, now())
    ON CONFLICT (key) DO UPDATE SET value = hub_kv.value || EXCLUDED.value, updated_at = now()`;
}

/**
 * Someone new on a line gets a card at the first stage of that line's board (source "Telnyx · <line>"),
 * so they show on the Pipeline and the Dashboard. Anyone with an open card there is left alone.
 */
async function ensureCard(contactId: string, name: string, phone: string, board: BoardKey, lineName: string) {
  try {
    await addToNewLead(contactId, name || pretty(phone), `Telnyx · ${lineName}`, board);
  } catch (e) {
    console.error("telnyx activity: couldn't add a pipeline card", e instanceof Error ? e.message : "unknown error");
  }
}

/** One inbound item on the contact's thread; it shows unread in the Inbox and the bell until opened. */
async function addToThread(input: {
  contactId: string | null;
  name: string;
  phone: string;
  activityId: string;
  body: string;
  at: number;
  media?: string[];
  board: BoardKey;
  kind: Kind;
  lineName: string;
  line: string | null;
  /** False when the caller already made the card (Facebook buyer texts). */
  card?: boolean;
}) {
  await ensureLineColumns().catch(() => null);
  const id = threadId(input.contactId, input.phone);
  const line = e164(input.line) ?? input.line;
  await sql`
    INSERT INTO hub_buyers (id, name, phone, last_in, last_touch, source)
    VALUES (${id}, ${input.name || pretty(input.phone)}, ${input.phone}, ${input.at}, ${input.at}, 'ghl')
    ON CONFLICT (id) DO UPDATE SET last_in = GREATEST(COALESCE(hub_buyers.last_in, 0), EXCLUDED.last_in),
      last_touch = GREATEST(COALESCE(hub_buyers.last_touch, 0), EXCLUDED.last_touch),
      phone = COALESCE(hub_buyers.phone, EXCLUDED.phone)`;
  try {
    await sql`
      INSERT INTO hub_buyer_replies (activity_id, buyer_id, body, at, outgoing, status, media, line)
      VALUES (${input.activityId}, ${id}, ${input.body}, ${input.at}, false, 'telnyx', ${input.media ?? []}, ${line})
      ON CONFLICT (activity_id) DO UPDATE SET line = COALESCE(hub_buyer_replies.line, EXCLUDED.line)`;
  } catch {
    await sql`
      INSERT INTO hub_buyer_replies (activity_id, buyer_id, body, at, outgoing, status, media)
      VALUES (${input.activityId}, ${id}, ${input.body}, ${input.at}, false, 'telnyx', ${input.media ?? []})
      ON CONFLICT (activity_id) DO NOTHING`;
  }
  // Unhandle it so a new text or call brings a closed thread back.
  await sql`UPDATE hub_buyer_marks SET handled = false WHERE buyer_id = ${id}`;
  if (input.contactId) {
    await rememberBoard(input.contactId, input.board);
    await touchDashboard(input.contactId, input.kind, input.at).catch(() => null);
    if (input.card !== false) await ensureCard(input.contactId, input.name, input.phone, input.board, input.lineName);
  }
}

/** A text to one of our Telnyx numbers. */
export async function logTelnyxText(input: { contactId: string | null; name: string; from: string; to: string | null; text: string; media: string[]; messageId: string | null; at?: number; card?: boolean }) {
  const at = input.at ?? Date.now();
  const line = await lineInfo(input.to);
  await addToThread({
    contactId: input.contactId,
    name: input.name,
    phone: input.from,
    activityId: `telnyx:${input.messageId ?? `${numberKey(input.from)}:${at}`}`,
    body: input.text,
    media: input.media,
    at,
    board: line.board,
    kind: "text",
    lineName: line.name,
    line: input.to,
    card: input.card,
  });
}

/** Someone called one of our numbers and nobody picked up. */
export async function logMissedCall(input: { contactId: string | null; name: string; from: string; to: string | null; sessionId: string; at?: number; card?: boolean }) {
  await ensureLineColumns().catch(() => null);
  const at = input.at ?? Date.now();
  const line = await lineInfo(input.to);
  const stored = e164(input.to) ?? input.to;
  const body = `📞 Missed call to ${line.name}${input.to ? ` · ${pretty(input.to)}` : ""}`;
  try {
    await sql`
      INSERT INTO hub_buyer_calls (id, buyer_id, contact_id, outcome, phone_status, note, by_name, at, line)
      VALUES (${`telnyx:${input.sessionId}`}, ${input.contactId ? ghlRowId(input.contactId) : telnyxRowId(input.from)}, ${input.contactId}, 'missed', null, ${body}, 'Telnyx', ${at}, ${stored})
      ON CONFLICT (id) DO UPDATE SET line = COALESCE(hub_buyer_calls.line, EXCLUDED.line)`;
  } catch {
    await sql`
      INSERT INTO hub_buyer_calls (id, buyer_id, contact_id, outcome, phone_status, note, by_name, at)
      VALUES (${`telnyx:${input.sessionId}`}, ${input.contactId ? ghlRowId(input.contactId) : telnyxRowId(input.from)}, ${input.contactId}, 'missed', null, ${body}, 'Telnyx', ${at})
      ON CONFLICT (id) DO NOTHING`;
  }
  await addToThread({
    contactId: input.contactId,
    name: input.name,
    phone: input.from,
    activityId: `telnyx:call:${input.sessionId}`,
    body,
    at,
    board: line.board,
    kind: "call",
    lineName: line.name,
    line: input.to,
    card: input.card,
  });
  return body;
}

/**
 * A voicemail left on one of our Telnyx numbers: on the caller's Inbox thread as "🎙 Voicemail (0:42)" with a
 * link to the recording. Returns the line for the GHL note.
 */
export async function logVoicemail(input: { contactId: string | null; from: string; to: string | null; sessionId: string; url: string; secs: number | null; at?: number }) {
  const at = input.at ?? Date.now();
  const line = await lineInfo(input.to);
  const len = input.secs ? ` (${Math.floor(input.secs / 60)}:${String(input.secs % 60).padStart(2, "0")})` : "";
  const body = `🎙 Voicemail${len} to ${line.name}\n${input.url}`;
  await addToThread({
    contactId: input.contactId,
    name: "",
    phone: input.from,
    activityId: `telnyx:vm:${input.sessionId}`,
    body,
    at,
    board: line.board,
    kind: "call",
    lineName: line.name,
    line: input.to,
    card: false,
  });
  return body;
}

/** An outbound text we sent from a Telnyx line, stored on the same thread the Inbox reads. */
export async function logOutboundTelnyx(input: { contactId: string | null; phone: string; from: string; text: string; activityId: string; at?: number }) {
  await ensureLineColumns().catch(() => null);
  const at = input.at ?? Date.now();
  const id = threadId(input.contactId, input.phone);
  const line = e164(input.from) ?? input.from;
  await sql`
    INSERT INTO hub_buyers (id, name, phone, last_touch, source)
    VALUES (${id}, ${pretty(input.phone)}, ${input.phone}, ${at}, 'ghl')
    ON CONFLICT (id) DO UPDATE SET last_touch = GREATEST(COALESCE(hub_buyers.last_touch, 0), EXCLUDED.last_touch),
      phone = COALESCE(hub_buyers.phone, EXCLUDED.phone)`;
  try {
    await sql`
      INSERT INTO hub_buyer_replies (activity_id, buyer_id, body, at, outgoing, status, media, line)
      VALUES (${input.activityId}, ${id}, ${input.text}, ${at}, true, 'telnyx', ${[]}, ${line})
      ON CONFLICT (activity_id) DO NOTHING`;
  } catch {
    await sql`
      INSERT INTO hub_buyer_replies (activity_id, buyer_id, body, at, outgoing, status, media)
      VALUES (${input.activityId}, ${id}, ${input.text}, ${at}, true, 'telnyx', ${[]})
      ON CONFLICT (activity_id) DO NOTHING`;
  }
  await sql`
    INSERT INTO hub_buyer_marks (buyer_id, read_at) VALUES (${id}, ${at})
    ON CONFLICT (buyer_id) DO UPDATE SET read_at = GREATEST(COALESCE(hub_buyer_marks.read_at, 0), EXCLUDED.read_at)`;
}

export type TelnyxAlert = { buyerId: string; name: string; body: string; at: number; call: boolean };

/** Unread Telnyx texts and missed calls, last two weeks, newest first: the bell's "Missed calls & texts". */
export async function unreadTelnyx(limit = 40): Promise<TelnyxAlert[]> {
  const rows = await sql`
    SELECT r.buyer_id, COALESCE(m.name, b.name) AS name, r.body, r.at, r.activity_id
    FROM hub_buyer_replies r
    JOIN hub_buyers b ON b.id = r.buyer_id
    LEFT JOIN hub_buyer_marks m ON m.buyer_id = r.buyer_id
    WHERE r.activity_id LIKE 'telnyx:%' AND NOT r.outgoing AND r.at > COALESCE(m.read_at, 0)
      AND NOT COALESCE(m.handled, false) AND r.at > ${Date.now() - 14 * 86_400_000}
    ORDER BY r.at DESC LIMIT ${limit}`;
  return rows.map((r) => ({
    buyerId: r.buyer_id as string,
    name: (r.name as string) || "Unknown",
    body: r.body as string,
    at: Number(r.at),
    call: (r.activity_id as string).startsWith("telnyx:call:"),
  }));
}
