import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { revalidateBoards } from "@/lib/hub/revalidate-boards";
import { syncGhlInbox } from "@/lib/hub/ghl-inbox";
import { syncGhlConversations } from "@/lib/integrations/ghl-conversations";

// Called by .github/workflows/ghl-conversations.yml. The repo is public:
// the response carries counts only, never contact or message data.
export const maxDuration = 300;

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  return given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  // Both mirrors: Our Buyers > Conversations, and the Inbox / Dashboard (which otherwise only syncs when a page is opened).
  const [result, inbox] = await Promise.all([syncGhlConversations(240_000), syncGhlInbox(240_000)]);
  revalidateBoards();
  return NextResponse.json({ ...result, inbox: { synced: inbox.synced, ok: !inbox.error } }, { status: result.error || inbox.error ? 502 : 200 });
}
