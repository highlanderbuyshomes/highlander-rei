import { createHash, timingSafeEqual } from "node:crypto";

/** Grok calls Highlander with `Authorization: Bearer <GROK_API_SECRET>`. Null means allowed; else the error response. */
export function grokAuth(req: Request): Response | null {
  const secret = process.env.GROK_API_SECRET;
  if (!secret) return Response.json({ error: "GROK_API_SECRET isn't set" }, { status: 503 });
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(secret).digest();
  return given && timingSafeEqual(a, b) ? null : Response.json({ error: "unauthorized" }, { status: 401 });
}

export function originOf(req: Request) {
  const u = new URL(req.url);
  const host = req.headers.get("x-forwarded-host") ?? u.host;
  const proto = req.headers.get("x-forwarded-proto") ?? u.protocol.replace(":", "");
  return `${proto}://${host}`;
}
