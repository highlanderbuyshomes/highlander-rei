import { grokAuth, originOf } from "@/lib/fb-deals/grok-auth";
import { grokPayload } from "@/lib/fb-deals/model";
import { loadDeals, updateDeal } from "@/lib/fb-deals/store";

/**
 * Grok's queue. GET → posts waiting to go out (`?status=posted` for posted ones).
 * POST { id, postUrl?, reach? } → mark a post as posted; send it again later to update its reach.
 */
export async function GET(req: Request) {
  const denied = grokAuth(req);
  if (denied) return denied;
  const status = new URL(req.url).searchParams.get("status") === "posted" ? "posted" : "queued";
  const origin = originOf(req);
  const deals = (await loadDeals()).filter((d) => d.status === status).map((d) => grokPayload(d, origin));
  return Response.json({ deals });
}

export async function POST(req: Request) {
  const denied = grokAuth(req);
  if (denied) return denied;
  const body = (await req.json().catch(() => null)) as { id?: unknown; postUrl?: unknown; reach?: unknown } | null;
  if (!body || typeof body.id !== "string") return Response.json({ error: "id is required" }, { status: 400 });
  const postUrl = typeof body.postUrl === "string" && /^https:\/\/\S+$/.test(body.postUrl) ? body.postUrl.slice(0, 500) : undefined;
  const reach = typeof body.reach === "number" && Number.isFinite(body.reach) && body.reach >= 0 ? Math.round(body.reach) : undefined;
  const cur = (await loadDeals()).find((d) => d.id === body.id);
  if (!cur) return Response.json({ error: "no such deal" }, { status: 404 });
  const next = await updateDeal(cur.id, {
    status: "posted",
    postedAt: cur.postedAt ?? new Date().toISOString(),
    ...(postUrl ? { postUrl } : {}),
    ...(reach != null ? { reach } : {}),
  });
  return Response.json({ ok: true, deal: next && grokPayload(next, originOf(req)) });
}
