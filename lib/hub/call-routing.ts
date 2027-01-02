/**
 * Settings → Phone Numbers → Calls & voicemail, saved under hub_kv "call_routing".
 * - forward: numbers rung after the owner's cell, in order, when someone calls one of our Telnyx numbers.
 * - voicemail: what a caller gets when nobody picks up (a greeting read aloud, or an uploaded recording).
 * - drops: messages the Dialer leaves on a contact's voicemail after the beep.
 */
export type VoicemailDrop = { id: string; name: string; text: string; audioUrl: string | null };
export type CallRouting = {
  forward: string[];
  ringSecs: number;
  voicemail: { on: boolean; greeting: string; audioUrl: string | null };
  drops: VoicemailDrop[];
};

export const CALL_ROUTING_KEY = "call_routing";
export const MAX_FORWARD = 5;
export const MAX_DROPS = 10;
export const RING_SECS = [15, 20, 25, 30] as const;
export const DEFAULT_GREETING = "Sorry we missed your call. Please leave your name and number after the tone and we'll call you right back.";

export const DEFAULT_ROUTING: CallRouting = { forward: [], ringSecs: 20, voicemail: { on: true, greeting: DEFAULT_GREETING, audioUrl: null }, drops: [] };

/** +1 and 10 digits from a US number written any way, else null. */
export function e164(v: string | null | undefined): string | null {
  const d = (v ?? "").replace(/\D/g, "");
  if (d.length === 10) return `+1${d}`;
  if (d.length === 11 && d.startsWith("1")) return `+${d}`;
  return null;
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const url = (v: unknown) => (typeof v === "string" && /^https:\/\/\S+$/.test(v) ? v : null);

/** Pure: whatever was stored (or posted), made safe to use. */
export function cleanRouting(raw: unknown): CallRouting {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const seen = new Set<string>();
  const forward = (Array.isArray(r.forward) ? r.forward : [])
    .map((n) => e164(typeof n === "string" ? n : ""))
    .filter((n): n is string => !!n && !seen.has(n) && !!seen.add(n))
    .slice(0, MAX_FORWARD);
  const secs = Number(r.ringSecs);
  const vm = (r.voicemail && typeof r.voicemail === "object" ? r.voicemail : {}) as Record<string, unknown>;
  const drops = (Array.isArray(r.drops) ? r.drops : [])
    .map((d) => (d && typeof d === "object" ? (d as Record<string, unknown>) : {}))
    .map((d) => ({ id: text(d.id, 40), name: text(d.name, 60), text: text(d.text, 600), audioUrl: url(d.audioUrl) }))
    .filter((d) => d.id && d.name && (d.text || d.audioUrl))
    .slice(0, MAX_DROPS);
  return {
    forward,
    ringSecs: (RING_SECS as readonly number[]).includes(secs) ? secs : DEFAULT_ROUTING.ringSecs,
    voicemail: { on: vm.on !== false, greeting: text(vm.greeting, 600) || DEFAULT_GREETING, audioUrl: url(vm.audioUrl) },
    drops,
  };
}

/** Pure: who rings, in order, for a call to one of our numbers. The owner's cell first; no number twice. */
export function ringChain(cell: string | null, forward: string[]): string[] {
  const out: string[] = [];
  for (const n of [cell, ...forward]) {
    const e = e164(n);
    if (e && !out.includes(e)) out.push(e);
  }
  return out;
}

/** "0:42" from seconds. */
export const clock = (secs: number) => `${Math.floor(secs / 60)}:${String(Math.max(0, Math.round(secs % 60))).padStart(2, "0")}`;
