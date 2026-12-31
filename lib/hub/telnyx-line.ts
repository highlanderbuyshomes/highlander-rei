import { numberKey } from "./number-roles";

/** US numbers as +1XXXXXXXXXX; null when it isn't a 10-digit US number. */
export function e164(phone: string | null | undefined): string | null {
  const d = (phone ?? "").replace(/\D/g, "");
  if (d.length === 10) return `+1${d}`;
  if (d.length === 11 && d.startsWith("1")) return `+${d}`;
  return null;
}

export const sameLine = (a: string | null | undefined, b: string | null | undefined) => {
  const x = numberKey(a ?? "");
  const y = numberKey(b ?? "");
  return x.length === 10 && x === y;
};

const PRETTY = /\((\d{3})\)\s*(\d{3})-(\d{4})/;
const E164 = /\+1(\d{10})/;

/**
 * The Telnyx line a missed-call note named, for rows stored before `line` was persisted.
 * Notes look like: "📞 Missed call to Facebook Deals Number · (480) 919-2344"
 */
export function lineFromMissedNote(note: string | null | undefined): string | null {
  if (!note) return null;
  const pretty = note.match(PRETTY);
  if (pretty) return `+1${pretty[1]}${pretty[2]}${pretty[3]}`;
  const e = note.match(E164);
  return e ? `+1${e[1]}` : null;
}

/** Stored line, else one parsed from a missed-call note. */
export function resolveLine(stored: string | null | undefined, note?: string | null): string | null {
  return e164(stored) ?? lineFromMissedNote(note);
}

/** True when a last name is missing or is just a phone number (auto-created contacts). */
export function hasRealLastName(lastName: string | null | undefined, phone?: string | null): boolean {
  const last = (lastName ?? "").trim();
  if (!last) return false;
  const digits = last.replace(/\D/g, "");
  if (digits.length >= 10) return false;
  if (phone && numberKey(last) === numberKey(phone) && numberKey(phone).length === 10) return false;
  return /[a-z]/i.test(last);
}

export function iso(at: number): string {
  return new Date(at).toISOString();
}

export function parseIso(v: unknown): number | null {
  if (typeof v !== "string" || !v.trim()) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}
