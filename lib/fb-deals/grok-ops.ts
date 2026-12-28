import { cleanUrl, grokPayload, newId, type FbDeal, type FbInquiry, type GroupPost } from "./model";
import { addInquiry, findDeal, loadDeals, loadInquiries, updateDeal } from "./store";
import { graphicSig } from "./grok-auth";

/** The payload Grok sees, with a graphic link that opens without a login. */
export const payloadFor = (d: FbDeal, origin: string) => grokPayload(d, origin, graphicSig(d.id));

// What Grok can do to Highlander, shared by the REST routes (/api/grok/*) and the Grok connector (/api/mcp/<key>).

const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

export type DealFilter = "queued" | "posted" | "waiting" | "all";

/** Deals for Grok: queued (cleared and waiting to go out) by default. Drafts and declined deals are never shown. */
export async function dealsFor(filter: DealFilter, origin: string) {
  const want = (d: FbDeal) =>
    filter === "all" ? ["agent_ok", "queued", "posted"].includes(d.status) : filter === "waiting" ? d.status === "agent_ok" : d.status === filter;
  return (await loadDeals()).filter(want).map((d) => payloadFor(d, origin));
}

/** One deal, with the groups it's already in. Only deals the agent okayed. */
export async function dealFor(id: string, origin: string) {
  const d = await findDeal(id);
  if (!d || !["agent_ok", "queued", "posted"].includes(d.status)) return null;
  return { ...payloadFor(d, origin), groupPosts: d.groupPosts ?? [] };
}

/**
 * A post went up. Marks the deal posted (first time), keeps its link and reach, and logs the group.
 * Refused for a deal the listing agent hasn't okayed.
 */
export async function markPosted(id: string, b: { postUrl?: unknown; reach?: unknown; group?: unknown }, by: GroupPost["by"] = "grok") {
  const cur = await findDeal(id);
  if (!cur) return { error: "no such deal" as const };
  if (!["agent_ok", "queued", "posted"].includes(cur.status)) return { error: "the listing agent hasn't okayed this deal" as const };
  const postUrl = cleanUrl(b.postUrl);
  const reach = typeof b.reach === "number" && Number.isFinite(b.reach) && b.reach >= 0 ? Math.round(b.reach) : null;
  const group = str(b.group, 120);
  const groupPosts = group ? [...(cur.groupPosts ?? []).filter((g) => g.group !== group), { group, url: postUrl, at: new Date().toISOString(), by }] : cur.groupPosts;
  const deal = await updateDeal(cur.id, {
    status: "posted",
    postedAt: cur.postedAt ?? new Date().toISOString(),
    ...(postUrl && !cur.postUrl ? { postUrl } : {}),
    ...(reach != null ? { reach } : {}),
    ...(groupPosts ? { groupPosts } : {}),
  });
  return { deal: deal! };
}

/** A comment or message on a post. */
export async function reportInquiry(b: Record<string, unknown> | null) {
  const dealId = str(b?.dealId, 80);
  const text = str(b?.text, 2000);
  if (!dealId || !text) return { error: "dealId and text are required" as const };
  if (!(await findDeal(dealId))) return { error: "no such deal" as const };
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
  return { inquiry: inq };
}

/** Inquiries, newest first: the "new" ones (nobody answered yet) by default. */
export async function inquiriesFor(status: "new" | "all", limit = 50) {
  return (await loadInquiries()).filter((i) => status === "all" || i.status === "new").slice(0, limit);
}
