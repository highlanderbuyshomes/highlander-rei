import { grokAuth } from "@/lib/fb-deals/grok-auth";
import { newId, type FbInquiry } from "@/lib/fb-deals/model";
import { addInquiry, findDeal } from "@/lib/fb-deals/store";

const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

/**
 * Grok reports a comment or message on a deal post.
 * POST { dealId, name, kind: "comment"|"message", source, text, reply?, phone?, email? }
 */
export async function POST(req: Request) {
  const denied = grokAuth(req);
  if (denied) return denied;
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const dealId = str(b?.dealId, 80);
  const text = str(b?.text, 2000);
  if (!dealId || !text) return Response.json({ error: "dealId and text are required" }, { status: 400 });
  if (!(await findDeal(dealId))) return Response.json({ error: "no such deal" }, { status: 404 });
  const reply = str(b?.reply, 2000);
  const inq: FbInquiry = {
    id: newId("inq"),
    dealId,
    name: str(b?.name, 80) ?? "Facebook user",
    kind: b?.kind === "message" ? "message" : "comment",
    source: str(b?.source, 120) ?? (b?.kind === "message" ? "Messenger" : "Facebook"),
    text,
    grokReply: reply,
    phone: str(b?.phone, 30),
    email: str(b?.email, 120),
    status: reply ? "replied" : "new",
    contactId: null,
    at: new Date().toISOString(),
  };
  await addInquiry(inq);
  return Response.json({ ok: true, id: inq.id });
}
