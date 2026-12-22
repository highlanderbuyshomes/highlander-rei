// Website opt-ins (Steven Culebro / eXp Realty): people who trade their info for access to the MLS deal.
// The GHL contact push follows THC's src/lib/ghl-signup.ts, minus its buyers-list card and note.
import { ensureSchema, sql } from "./db";
import { ghlConfig, upsertContactResult } from "./ghl";

export type SignupInput = { name: string; email: string | null; phone: string | null; source: string };
export type Signup = SignupInput & { id: string; ghlContactId: string | null; createdAt: string };

export const SIGNUP_TAG = "website-signup";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A string field, trimmed, control characters dropped, cut to `max`; anything else is "". */
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max).trim() : "");

/** A public form body -> a clean signup, or why not. Needs an email or a phone. */
export function parseSignup(raw: unknown): { ok: true; value: SignupInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, error: "Send a JSON object." };
  const r = raw as Record<string, unknown>;
  const emailRaw = typeof r.email === "string" ? r.email.trim().toLowerCase() : "";
  const phoneRaw = typeof r.phone === "string" ? r.phone.trim() : "";
  if (emailRaw && (emailRaw.length > 254 || !EMAIL.test(emailRaw))) return { ok: false, error: "Enter a valid email." };
  const digits = phoneRaw.replace(/\D/g, "");
  if (phoneRaw && (!/^[\d\s()+.-]+$/.test(phoneRaw) || digits.length < 10 || digits.length > 15)) return { ok: false, error: "Enter a valid phone number." };
  if (!emailRaw && !digits) return { ok: false, error: "Enter an email or phone number." };
  return { ok: true, value: { name: text(r.name, 120), email: emailRaw || null, phone: digits || null, source: text(r.source, 80) } };
}

/** Saves one opt-in; the same email (stored lowercase) updates its earlier row. Returns the row id. */
export async function saveSignup(s: SignupInput): Promise<string> {
  await ensureSchema();
  const rows = await sql`
    INSERT INTO hub_signups (id, name, email, phone, source) VALUES (${crypto.randomUUID()}, ${s.name}, ${s.email}, ${s.phone}, ${s.source})
    ON CONFLICT (email) DO UPDATE SET
      name = COALESCE(NULLIF(EXCLUDED.name, ''), hub_signups.name),
      phone = COALESCE(EXCLUDED.phone, hub_signups.phone),
      source = COALESCE(NULLIF(EXCLUDED.source, ''), hub_signups.source),
      updated_at = now()
    RETURNING id`;
  return String(rows[0].id);
}

/** Creates or matches the GHL contact (tag `website-signup`) and stores its id. Never throws. */
export async function syncSignupToGhl(id: string, s: SignupInput) {
  if (!ghlConfig()) return;
  try {
    const phone = s.phone && s.phone.length === 10 ? `+1${s.phone}` : s.phone ? `+${s.phone}` : null;
    const { id: contactId } = await upsertContactResult({ name: s.name || s.email || "Website signup", email: s.email, phone, tags: [SIGNUP_TAG], source: "Website signup" });
    await sql`UPDATE hub_signups SET ghl_contact_id = ${contactId}, updated_at = now() WHERE id = ${id}`;
  } catch (e) {
    console.error("Website signup: GHL push failed", e);
  }
}

/** Newest first. */
export async function listSignups(): Promise<Signup[]> {
  await ensureSchema();
  const rows = await sql`SELECT id, name, email, phone, source, ghl_contact_id, created_at FROM hub_signups ORDER BY created_at DESC LIMIT 2000`;
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name ?? ""),
    email: (r.email as string | null) ?? null,
    phone: (r.phone as string | null) ?? null,
    source: String(r.source ?? ""),
    ghlContactId: (r.ghl_contact_id as string | null) ?? null,
    createdAt: new Date(r.created_at as string).toISOString(),
  }));
}
