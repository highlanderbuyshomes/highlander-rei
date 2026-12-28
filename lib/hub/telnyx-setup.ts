import "server-only";

// Standard setup for every Telnyx number Highlander owns, run each time Settings → Phone Numbers opens:
// - Calls: a number with no voice app is put on Highlander's (TELNYX_CONNECTION_ID) at once, so calls to
//   it ring through and missed calls are logged. Telnyx charges nothing for this.
// - Texting: a number off Highlander's messaging profile (TELNYX_MESSAGING_PROFILE_ID) is flagged with a
//   "Turn on texting" button. Telnyx bills $0.10/month for it, so it waits for a click.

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

/** Every Telnyx number with what's on; puts any number without a voice app on Highlander's. Null without a key. */
export async function setupTelnyxNumbers(): Promise<{ numbers: NumberSetup[]; added: string[] } | null> {
  if (!process.env.TELNYX_API_KEY) return null;
  const connection = process.env.TELNYX_CONNECTION_ID;
  const profile = process.env.TELNYX_MESSAGING_PROFILE_ID;
  const raw = await listNumbers();
  const added: string[] = [];
  const numbers: NumberSetup[] = [];
  for (const n of raw) {
    let voice = !!n.connection_id;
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
        added.push(n.phone_number);
      }
    }
    numbers.push({ id: n.id, number: n.phone_number, voice, texting: !!n.messaging_profile_id && (!profile || n.messaging_profile_id === profile) });
  }
  return { numbers, added };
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
