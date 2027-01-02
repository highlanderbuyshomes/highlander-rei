import { kvGet, kvSet } from "./db";
import { numberKey } from "./number-roles";
import { textLines } from "./text-lines";
import type { BoardKey } from "./boards";

/**
 * Which of our numbers a text to a contact goes out from, and which number sent what.
 *
 * Order: a number picked for one text, else the number saved for the contact ("Always for this contact"),
 * else the board's pipeline number (the GHL number set to that audience on Settings → Phone Numbers),
 * else nothing and GHL uses its own default.
 */

export type FromLine = { number: string; label: string };
export type FromOptions = { lines: FromLine[]; pipeline: string | null; saved: string | null };

const savedKey = (contactId: string) => `sms_from:${contactId}`;
const sentKey = (contactId: string) => `sms_sent:${contactId}`;
/** Most recent texts remembered per contact (older ones just lose their number tag). */
const MAX_SENT = 300;

/** Pure: the number a text goes out from. A pick that isn't one of our numbers is ignored. */
export function chooseFrom(o: { once?: string | null; saved?: string | null; pipeline?: string | null; lines: FromLine[] }): string | null {
  const ours = new Set(o.lines.map((l) => numberKey(l.number)));
  const pick = (n: string | null | undefined) => (n && ours.has(numberKey(n)) ? o.lines.find((l) => numberKey(l.number) === numberKey(n))!.number : null);
  return pick(o.once) ?? pick(o.saved) ?? o.pipeline ?? null;
}

/** Pure: the board's pipeline number from the GHL numbers and their Settings roles. */
export function pipelineNumber(lines: { number: string; role: string | null }[], board: BoardKey): string | null {
  return lines.find((l) => l.role === board)?.number ?? null;
}

/** Pure: remember one more sent text, keeping the newest MAX_SENT. */
export function addSent(map: Record<string, string>, messageId: string, number: string): Record<string, string> {
  const next = { ...map, [messageId]: number };
  const keys = Object.keys(next);
  return keys.length > MAX_SENT ? Object.fromEntries(keys.slice(-MAX_SENT).map((k) => [k, next[k]])) : next;
}

/** GHL numbers the team can text a contact from, with the board's default and the contact's saved pick. */
export async function fromOptions(contactId: string, board: BoardKey): Promise<FromOptions> {
  const [all, saved] = await Promise.all([textLines().catch(() => []), kvGet<string>(savedKey(contactId)).catch(() => null)]);
  const ghl = all.filter((l) => l.via === "ghl" && !l.disabled);
  return { lines: ghl.map((l) => ({ number: l.number, label: l.label })), pipeline: pipelineNumber(ghl, board), saved };
}

export async function resolveFrom(contactId: string, board: BoardKey, once?: string | null): Promise<string | null> {
  const o = await fromOptions(contactId, board);
  return chooseFrom({ ...o, once });
}

/** "Always for this contact"; null goes back to the pipeline number. */
export async function saveFrom(contactId: string, number: string | null) {
  await kvSet(savedKey(contactId), number);
}

export async function recordSent(contactId: string, messageId: string, number: string) {
  const map = (await kvGet<Record<string, string>>(sentKey(contactId)).catch(() => null)) ?? {};
  await kvSet(sentKey(contactId), addSent(map, messageId, number));
}

/** GHL message id → the number it went out from, for texts sent from Highlander. */
export async function sentFrom(contactId: string): Promise<Record<string, string>> {
  return (await kvGet<Record<string, string>>(sentKey(contactId)).catch(() => null)) ?? {};
}
