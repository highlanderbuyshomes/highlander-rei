import "server-only";
import { kvSet } from "./db";
import { TELNYX_NUMBERS_KEY } from "./owner-cell";

// Standard setup for every Telnyx number Highlander owns, run each time Settings → Phone Numbers opens:
// every number is put on Highlander's voice app (TELNYX_CONNECTION_ID) and messaging profile
// (TELNYX_MESSAGING_PROFILE_ID), including numbers still on another app or profile such as My Dialer's,
// so all calls and texts reach Highlander's webhooks (ring and forward to the owner's cell, phone alerts).
// Steven approved this and the $0.10/month per number Telnyx bills for texting on 2027-01-01.
// The list of numbers is saved as kv telnyx_numbers (Highlander's own lines, never forwarded to).

const TELNYX = "https://api.telnyx.com/v2";

export type NumberSetup = { id: string; number: string; voice: boolean; texting: boolean };

const auth = () => ({ Authorization: `Bearer ${process.env.TELNYX_API_KEY}`, "Content-Type": "application/json" });

async function listNumbers(): Promise<{ id: string; phone_number: string; connection_id: string | null; messaging_profile_id: string | null }[]> {
  const res = await fetch(`${TELNYX}/phone_numbers?page[size]=100`, { headers: auth(), cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`Telnyx ${res.status}`);
  const { data } = (await res.json()) as { data?: { id?: string; phone_number?: string; status?: string; connection_id?: string | null; messaging_profile_id?: string | null }[] };
  return (data ?? [])
    .filter((n) => n.id && n.phone_number && (!n.status || n.status === "active"))
    .map((n) => ({ id: n.id!, phone_number: n.phone_number!, connection_id: n.connection_id || null, messaging_profile_id: n.messaging_profile_id || null }));
}

/**
 * Every Telnyx number with what's on; moves any number not on Highlander's voice app or messaging profile
 * onto them. `added`: numbers that had no voice app; `moved`: numbers whose voice app or profile changed.
 * Null without a key.
 */
export async function setupTelnyxNumbers(): Promise<{ numbers: NumberSetup[]; added: string[]; moved: string[] } | null> {
  if (!process.env.TELNYX_API_KEY) return null;
  const connection = process.env.TELNYX_CONNECTION_ID;
  const profile = process.env.TELNYX_MESSAGING_PROFILE_ID;
  const raw = await listNumbers();
  await kvSet(TELNYX_NUMBERS_KEY, raw.map((n) => n.phone_number)).catch(() => null);
  const added: string[] = [];
  const moved: string[] = [];
  const numbers: NumberSetup[] = [];
  for (const n of raw) {
    let voice = !!n.connection_id && (!connection || n.connection_id === connection);
    let texting = !!n.messaging_profile_id && (!profile || n.messaging_profile_id === profile);
    let changed = false;
    if (!voice && connection) {
      const r = await fetch(`${TELNYX}/phone_numbers/${encodeURIComponent(n.id)}`, {
        method: "PATCH",
        headers: auth(),
        body: JSON.stringify({ connection_id: connection }),
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      }).catch(() => null);
      if (r?.ok) {
        voice = true;
        changed = true;
        if (!n.connection_id) added.push(n.phone_number);
      }
    }
    if (!texting && profile && "ok" in (await turnOnTexting(n.id))) {
      texting = true;
      changed = true;
    }
    if (changed) moved.push(n.phone_number);
    numbers.push({ id: n.id, number: n.phone_number, voice, texting });
  }
  return { numbers, added, moved };
}

/** Puts one number on Highlander's messaging profile ($0.10/month at Telnyx). */
export async function turnOnTexting(id: string): Promise<{ ok: true } | { error: string }> {
  const profile = process.env.TELNYX_MESSAGING_PROFILE_ID;
  if (!process.env.TELNYX_API_KEY || !profile) return { error: "Add TELNYX_MESSAGING_PROFILE_ID to Highlander's Vercel settings first." };
  const r = await fetch(`${TELNYX}/phone_numbers/${encodeURIComponent(id)}/messaging`, {
    method: "PATCH",
    headers: auth(),
    body: JSON.stringify({ messaging_profile_id: profile }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!r?.ok) return { error: `Telnyx didn't take it${r ? ` (${r.status})` : ""}.` };
  return { ok: true };
}
