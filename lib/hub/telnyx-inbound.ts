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
