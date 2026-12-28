import { grokAuth } from "@/lib/fb-deals/grok-auth";
import { reportInquiry } from "@/lib/fb-deals/grok-ops";

/**
 * Grok reports a comment or message on a deal post.
 * POST { dealId, name, kind: "comment"|"message", source, text, reply?, phone?, email? }
 */
export async function POST(req: Request) {
  const denied = grokAuth(req);
  if (denied) return denied;
  const r = await reportInquiry((await req.json().catch(() => null)) as Record<string, unknown> | null);
  if ("error" in r) return Response.json({ error: r.error }, { status: r.error === "no such deal" ? 404 : 400 });
  return Response.json({ ok: true, id: r.inquiry.id });
}
