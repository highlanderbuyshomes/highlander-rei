import { numberKey } from "./number-roles";
import { isStartText, isStopText } from "./sms-optout";

/** The most a forwarded text to the owner's cell can be. */
export const FORWARD_MAX = 1200;

export const prettyPhone = (p: string) => {
  const d = numberKey(p);
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : p;
};

const same = (a: string, b: string) => {
  const x = numberKey(a);
  return x.length === 10 && x === numberKey(b);
};

/** True when a text came from the owner's own cell (e.g. tapping Reply on a forwarded text). */
export const isOwner = (from: string, owner: string | null) => Boolean(owner) && same(from, owner!);

/**
 * Whether an inbound text goes on to the owner's cell: not without a cell, never from the cell itself or
 * another Highlander line (no loops), and not STOP / START (handled as opt-outs).
 */
export function shouldForward(input: { from: string; text: string; owner: string | null; lines: string[]; enabled?: boolean }): boolean {
  const { from, text, owner, lines, enabled = true } = input;
  if (!owner || !enabled) return false;
  if (same(from, owner)) return false;
  if (lines.some((l) => same(from, l))) return false;
  if (isStopText(text) || isStartText(text)) return false;
  return true;
}

/** The forwarded text: line, sender, message, pictures, then the Inbox link (always kept, always last). */
export function forwardBody(input: { line: string; lineName: string; from: string; name: string | null; text: string; media: string[]; url: string }): string {
  const line = prettyPhone(input.line);
  const lineName = input.lineName.trim();
  const head = lineName && lineName !== line ? `Highlander ${lineName} ${line}` : `Highlander ${line}`;
  const from = `From ${prettyPhone(input.from)}${input.name?.trim() ? ` · ${input.name.trim()}` : ""}`;
  const pics = input.media.map((u) => `📷 ${u}`);
  const link = `Reply in Highlander: ${input.url}`;
  const fixed = [head, from, ...pics, link].join("\n").length;
  let text = input.text.trim();
  // Room left for the message, counting its own newline.
  const room = FORWARD_MAX - fixed - 1;
  if (text.length > room) text = room > 1 ? `${text.slice(0, room - 1)}…` : "";
  return [head, from, text, ...pics, link].filter(Boolean).join("\n");
}
