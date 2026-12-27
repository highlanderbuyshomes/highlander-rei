import { NextResponse } from "next/server";
import { requireHubAdmin } from "@/lib/hub/auth";
import { BOARDS, type BoardKey } from "@/lib/hub/boards";
import { ghlConfig, ghlContactUrl } from "@/lib/hub/ghl";
import { buyerRecord, ensureGhlContact } from "@/lib/hub/ghl-buyers";
import { rowGhlContact } from "@/lib/hub/dialer-store";

/**
 * A Call link for a buyer with no GHL contact yet (see useCallLink): makes the contact from the buyer
 * record, then opens it in LeadConnector so the call goes out from the GHL number.
 */
export async function GET(request: Request) {
  await requireHubAdmin();
  const params = new URL(request.url).searchParams;
  const buyerId = params.get("buyer") ?? "";
  const board = (BOARDS.find((b) => b.key === params.get("board"))?.key ?? "buyers") as BoardKey;
  if (!ghlConfig()) return new NextResponse("GHL isn't connected, so calls can't go through LeadConnector.", { status: 503 });
  // A row of an uploaded Dialer list: its contact is made from the row.
  if (buyerId.startsWith("dialer:row:")) {
    try {
      const cid = await rowGhlContact(buyerId);
      if (cid) return NextResponse.redirect(ghlContactUrl(cid));
    } catch (e) {
      return new NextResponse(e instanceof Error ? e.message : "Couldn't open this contact in GHL.", { status: 502 });
    }
  }
  const b = buyerId ? await buyerRecord(buyerId, board).catch(() => null) : null;
  if (!b) return new NextResponse("Buyer not found.", { status: 404 });
  try {
    return NextResponse.redirect(ghlContactUrl(await ensureGhlContact(b)));
  } catch (e) {
    return new NextResponse(e instanceof Error ? e.message : "Couldn't open this contact in GHL.", { status: 502 });
  }
}
