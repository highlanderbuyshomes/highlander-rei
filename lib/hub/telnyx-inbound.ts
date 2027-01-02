import { createPublicKey, verify } from "node:crypto";

/** DER header that turns Telnyx's raw 32-byte Ed25519 public key into an SPKI key Node can load. */
const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");
/** Telnyx signs `timestamp|body`; older timestamps are treated as replays. */
const MAX_AGE_S = 300;

/** True when Telnyx signed this body (TELNYX_PUBLIC_KEY, from Telnyx > Keys & Credentials > Public Key). */
export function verifyTelnyx(rawBody: string, signature: string | null, timestamp: string | null, publicKeyB64: string, nowS = Date.now() / 1000): boolean {
  if (!signature || !timestamp) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(nowS - ts) > MAX_AGE_S) return false;
  try {
    const key = createPublicKey({ key: Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(publicKeyB64, "base64")]), format: "der", type: "spki" });
    return verify(null, Buffer.from(`${timestamp}|${rawBody}`), key, Buffer.from(signature, "base64"));
  } catch {
    return false;
  }
}

export type InboundText = { id: string | null; from: string; to: string | null; text: string; media: string[] };

/** The reply in a Telnyx messaging webhook, or null for any other event (delivery receipts, sent, etc.). */
export function inboundText(body: unknown): InboundText | null {
  const data = (body as { data?: { event_type?: string; payload?: Record<string, unknown> } } | null)?.data;
  if (data?.event_type !== "message.received" || !data.payload) return null;
  const p = data.payload as {
    id?: string;
    from?: { phone_number?: string };
    to?: { phone_number?: string }[] | { phone_number?: string };
    text?: string;
    media?: { url?: string }[];
  };
  const from = p.from?.phone_number?.trim();
  if (!from) return null;
  const to = (Array.isArray(p.to) ? p.to[0] : p.to)?.phone_number ?? null;
  const media = (p.media ?? []).map((m) => m.url).filter((u): u is string => Boolean(u));
  const text = (p.text ?? "").trim();
  if (!text && !media.length) return null;
  return { id: p.id ?? null, from, to, text, media };
}

/** The note logged on the contact. */
export function replyNote(m: InboundText): string {
  const head = m.to ? `Text reply to Telnyx ${m.to}:` : "Text reply (Telnyx):";
  return [head, m.text, ...m.media.map((u) => `Picture: ${u}`)].filter(Boolean).join("\n");
}

/**
 * What we ask Telnyx to hand back on every event of a call, so the webhook knows what the call is for:
 * - hlr: a call Highlander placed from the dialer; ring `cell` once the contact answers.
 * - test: a test call from Settings; say which line it is, then hang up.
 * - ring: the leg ringing one of our phones for someone who called one of our numbers (`a` is their call,
 *   `i` which phone in the forwarding order).
 * - vm: their call, hearing the voicemail greeting and then recording.
 * - drop: a dialer call that reached voicemail, hearing the voicemail drop `d`.
 * `drop` on hlr: leave that voicemail drop if a machine answers.
 */
export type CallState =
  | { k: "hlr"; cell: string; from: string; drop?: string }
  | { k: "test"; from: string }
  | { k: "ring"; a: string; caller: string; line: string; i?: number }
  | { k: "vm"; a: string; caller: string; line: string }
  | { k: "drop"; from: string; d: string };

export const encodeCallState = (s: CallState) => Buffer.from(JSON.stringify(s)).toString("base64");

const str = (v: unknown): v is string => typeof v === "string" && v.length > 0;

export function decodeCallState(v: unknown): CallState | null {
  if (typeof v !== "string" || !v) return null;
  try {
    const s = JSON.parse(Buffer.from(v, "base64").toString("utf8")) as Record<string, unknown>;
    if (s.k === "hlr" && str(s.cell) && str(s.from)) return { k: "hlr", cell: s.cell, from: s.from, ...(str(s.drop) ? { drop: s.drop } : {}) };
    if (s.k === "test" && str(s.from)) return { k: "test", from: s.from };
    if (s.k === "ring" && str(s.a) && str(s.caller) && str(s.line))
      return { k: "ring", a: s.a, caller: s.caller, line: s.line, ...(Number.isInteger(s.i) && (s.i as number) >= 0 ? { i: s.i as number } : {}) };
    if (s.k === "vm" && str(s.a) && str(s.caller) && str(s.line)) return { k: "vm", a: s.a, caller: s.caller, line: s.line };
    if (s.k === "drop" && str(s.from) && str(s.d)) return { k: "drop", from: s.from, d: s.d };
    return null;
  } catch {
    return null;
  }
}

export type CallEvent = {
  type: string;
  callControlId: string;
  state: CallState | null;
  /** "incoming" for someone calling one of our numbers. */
  direction: string | null;
  from: string | null;
  to: string | null;
  sessionId: string | null;
  hangupCause: string | null;
  /** Machine detection: human, machine or not_sure; greeting end: beep_detected, ended or not_sure. */
  result: string | null;
  /** A saved recording (expires at Telnyx in about 10 minutes) and its length in seconds. */
  recordingUrl: string | null;
  recordingSecs: number | null;
};

function recordingUrl(p: Record<string, unknown>): string | null {
  const pick = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>).mp3 : null);
  const u = pick(p.recording_urls) ?? pick(p.public_recording_urls);
  return typeof u === "string" && /^https:\/\//.test(u) ? u : null;
}

function recordingSecs(p: Record<string, unknown>): number | null {
  const a = Date.parse(String(p.recording_started_at ?? ""));
  const b = Date.parse(String(p.recording_ended_at ?? ""));
  return Number.isFinite(a) && Number.isFinite(b) && b >= a ? Math.round((b - a) / 1000) : null;
}

/** A Call Control event: the event, the call's id, our state, and who's calling whom. */
export function callEvent(body: unknown): CallEvent | null {
  const data = (body as { data?: { event_type?: string; payload?: Record<string, unknown> } } | null)?.data;
  const p = data?.payload;
  if (!data?.event_type || !p || !str(p.call_control_id)) return null;
  const s = (v: unknown) => (str(v) ? v : null);
  return {
    type: data.event_type,
    callControlId: p.call_control_id,
    state: decodeCallState(p.client_state),
    direction: s(p.direction),
    from: s(p.from),
    to: s(p.to),
    sessionId: s(p.call_session_id),
    hangupCause: s(p.hangup_cause),
    result: s(p.result),
    recordingUrl: recordingUrl(p),
    recordingSecs: recordingSecs(p),
  };
}
