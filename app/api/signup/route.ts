import { after } from "next/server";
import { alertNewLead } from "@/lib/hub/alerts";
import { kvGet } from "@/lib/hub/db";
import { parseSignup, saveSignup, syncSignupToGhl } from "@/lib/hub/signups";

/**
 * Public opt-in from Steven's website: name + email or phone in exchange for the MLS deal link.
 * Reached without a session (proxy.ts only guards /admin). Browsers may call it only from the
 * origins in kv `signup_origins` (Settings); the deal link comes from kv `signup_deal_url`.
 */

const MAX_BYTES = 10_240;
const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 10;
const hits = new Map<string, { count: number; resetAt: number }>();

/** Per-IP limit (in memory, per instance), like lib/leadGuard.ts. */
function limited(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (!ip) return false;
  const now = Date.now();
  const b = hits.get(ip);
  if (!b || b.resetAt < now) {
    if (hits.size > 5000) hits.clear();
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  return ++b.count > MAX_PER_WINDOW;
}

/** kv `signup_origins`: a list, or one origin per line. */
async function allowedOrigins(): Promise<string[]> {
  const v = await kvGet<string[] | string>("signup_origins").catch(() => null);
  const list = Array.isArray(v) ? v : typeof v === "string" ? v.split(/[\s,]+/) : [];
  return list.map((o) => String(o).trim().replace(/\/+$/, "")).filter(Boolean);
}

/** CORS headers for an allowed origin; null when the origin is cross-site and not allowed. */
async function cors(req: Request): Promise<Record<string, string> | null> {
  const origin = req.headers.get("origin");
  if (!origin) return {};
  if (origin === new URL(req.url).origin) return {};
  if (!(await allowedOrigins()).includes(origin)) return null;
  return { "Access-Control-Allow-Origin": origin, Vary: "Origin" };
}

const json = (body: unknown, status: number, headers: Record<string, string> = {}) => Response.json(body, { status, headers });

export async function OPTIONS(req: Request) {
  const h = await cors(req);
  if (!h) return new Response(null, { status: 403 });
  return new Response(null, {
    status: 204,
    headers: { ...h, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400" },
  });
}

export async function POST(req: Request) {
  const h = await cors(req);
  if (!h) return json({ ok: false, error: "Origin not allowed" }, 403);
  if (!/^application\/json\b/i.test(req.headers.get("content-type") ?? "")) return json({ ok: false, error: "Send JSON." }, 415, h);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) return json({ ok: false, error: "Too large." }, 413, h);
  const text = await req.text();
  if (new TextEncoder().encode(text).length > MAX_BYTES) return json({ ok: false, error: "Too large." }, 413, h);
  if (limited(req)) return json({ ok: false, error: "Too many signups. Try again later." }, 429, h);

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ ok: false, error: "Send valid JSON." }, 400, h);
  }
  // Honeypot: a hidden "website" field only bots fill in. Look successful, save nothing.
  const trap = body && typeof body === "object" ? (body as Record<string, unknown>).website : undefined;
  if (trap !== undefined && trap !== null && trap !== "") return json({ ok: true, dealUrl: null }, 200, h);

  const parsed = parseSignup(body);
  if (!parsed.ok) return json({ ok: false, error: parsed.error }, 400, h);

  try {
    const id = await saveSignup(parsed.value);
    after(() => syncSignupToGhl(id, parsed.value));
    after(() => alertNewLead({ name: parsed.value.name || parsed.value.email || parsed.value.phone || "", source: "Website signup" }));
    const dealUrl = await kvGet<string>("signup_deal_url").catch(() => null);
    return json({ ok: true, dealUrl: typeof dealUrl === "string" && dealUrl.trim() ? dealUrl.trim() : null }, 200, h);
  } catch (e) {
    console.error("Website signup failed", e);
    return json({ ok: false, error: "Could not save. Try again." }, 500, h);
  }
}
