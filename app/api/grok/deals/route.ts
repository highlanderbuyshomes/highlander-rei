import { grokAuth, originOf } from "@/lib/fb-deals/grok-auth";
import { dealsFor, markPosted, payloadFor } from "@/lib/fb-deals/grok-ops";

/**
 * Grok's queue. GET → posts waiting to go out (`?status=posted` for posted ones).
 * POST { id, postUrl?, reach?, group? } → mark a post as posted; send it again later to update its reach.
 */
export async function GET(req: Request) {
  const denied = grokAuth(req);
  if (denied) return denied;
  const status = new URL(req.url).searchParams.get("status") === "posted" ? "posted" : "queued";
  return Response.json({ deals: await dealsFor(status, originOf(req)) });
}

export async function POST(req: Request) {
  const denied = grokAuth(req);
  if (denied) return denied;
  const body = (await req.json().catch(() => null)) as { id?: unknown; postUrl?: unknown; reach?: unknown; group?: unknown } | null;
  if (!body || typeof body.id !== "string") return Response.json({ error: "id is required" }, { status: 400 });
  const r = await markPosted(body.id, body);
  if ("error" in r) return Response.json({ error: r.error }, { status: r.error === "no such deal" ? 404 : 409 });
  return Response.json({ ok: true, deal: payloadFor(r.deal, originOf(req)) });
}
