import { ghl, ghlConfig } from "./ghl";
import { swr } from "./swr";

/** A number we can text from: one of the GHL sub-account's numbers, or a Telnyx number. */
export type TextLine = { id: string; via: "ghl" | "telnyx"; number: string; label: string; disabled?: string };

const TELNYX = "https://api.telnyx.com/v2";
export const telnyxTextingReady = () => Boolean(process.env.TELNYX_API_KEY && process.env.TELNYX_MESSAGING_PROFILE_ID);

/** Phone-like strings anywhere in GHL's phone-system response (its shape varies by account). */
function numbersIn(v: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(v)) v.forEach((x) => numbersIn(x, out));
  else if (v && typeof v === "object") {
    for (const [k, x] of Object.entries(v)) {
      if (typeof x === "string" && /^(phone_?number|number|phone)$/i.test(k) && x.replace(/\D/g, "").length >= 10) out.add(x);
      else if (typeof x === "object") numbersIn(x, out);
    }
  }
  return out;
}

async function ghlNumbers(): Promise<string[]> {
  const cfg = ghlConfig();
  if (!cfg) return [];
  const { value } = await swr("ghl-text-numbers", 3600_000, 24 * 3600_000, async () => {
    const owned = await ghl<unknown>(`/phone-system/numbers/location/${cfg.locationId}`).then((r) => [...numbersIn(r)]).catch(() => [] as string[]);
    if (owned.length) return owned;
    const phone = await ghl<{ location?: { phone?: string | null } }>(`/locations/${cfg.locationId}`).then((r) => r.location?.phone ?? null).catch(() => null);
    return phone ? [phone] : [];
  });
  return value;
}

async function telnyxNumbers(): Promise<string[]> {
  if (!process.env.TELNYX_API_KEY) return [];
  const { value } = await swr("telnyx-numbers", 3600_000, 24 * 3600_000, async () => {
    const res = await fetch(`${TELNYX}/phone_numbers?page[size]=100`, { headers: { Authorization: `Bearer ${process.env.TELNYX_API_KEY}` }, cache: "no-store" });
    if (!res.ok) return [];
    const { data } = (await res.json()) as { data?: { phone_number?: string; status?: string }[] };
    return (data ?? []).filter((n) => n.phone_number && (!n.status || n.status === "active")).map((n) => n.phone_number!);
  });
  return value;
}

/** Every number we can text from. `fallbackTelnyx`: My Dialer's number, shown (greyed out) when Highlander has no Telnyx key. */
export async function textLines(fallbackTelnyx: string | null = null): Promise<TextLine[]> {
  const [g, t] = await Promise.all([ghlNumbers().catch(() => []), telnyxNumbers().catch(() => [])]);
  const lines: TextLine[] = g.map((n) => ({ id: `ghl:${n}`, via: "ghl" as const, number: n, label: "GHL" }));
  const ready = telnyxTextingReady();
  const tel = t.length ? t : fallbackTelnyx ? [fallbackTelnyx] : [];
  for (const n of tel) {
    lines.push({ id: `telnyx:${n}`, via: "telnyx", number: n, label: "Telnyx", ...(ready ? {} : { disabled: "Add TELNYX_API_KEY and TELNYX_MESSAGING_PROFILE_ID to Highlander's Vercel settings to text from Telnyx." }) });
  }
  return lines;
}

/** One text from a Telnyx number. */
export async function telnyxSms(from: string, to: string, text: string): Promise<void> {
  if (!telnyxTextingReady()) throw new Error("Telnyx texting isn't set up for Highlander yet.");
  const res = await fetch(`${TELNYX}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.TELNYX_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_profile_id: process.env.TELNYX_MESSAGING_PROFILE_ID, from, to, text }),
    cache: "no-store",
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { errors?: { detail?: string; title?: string }[] };
    throw new Error(body.errors?.[0]?.detail || body.errors?.[0]?.title || `Telnyx error ${res.status}`);
  }
}
