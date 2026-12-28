import { createHash, createHmac, timingSafeEqual } from "node:crypto";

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

const same = (a: string, b: string) => {
  const x = createHash("sha256").update(a).digest();
  const y = createHash("sha256").update(b).digest();
  return timingSafeEqual(x, y);
};

/** The Grok connector's URL carries the secret: /api/mcp/<GROK_API_SECRET>. */
export function grokKeyOk(key: string | null | undefined) {
  const secret = process.env.GROK_API_SECRET;
  return !!secret && !!key && same(key, secret);
}

/** A signature for one deal's graphic, so a link Grok was handed opens without a login. Null without a secret. */
export function graphicSig(id: string) {
  const secret = process.env.GROK_API_SECRET;
  return secret ? createHmac("sha256", secret).update(`fb-graphic:${id}`).digest("hex").slice(0, 32) : null;
}

export function graphicSigOk(id: string, sig: string | null) {
  const want = graphicSig(id);
  return !!want && !!sig && same(sig, want);
}
