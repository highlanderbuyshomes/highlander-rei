import { NextResponse } from "next/server";
import { addContactNote, addTags, ghlConfig, upsertContact } from "@/lib/hub/ghl";
import { findContact } from "@/lib/hub/ghl-pipeline";
import { inboundText, replyNote, verifyTelnyx } from "@/lib/hub/telnyx-inbound";
import { recordAgentReply } from "@/lib/fb-deals/permission";
import { recordBuyerText } from "@/lib/fb-deals/buyer-text";
import { logTelnyxText } from "@/lib/hub/telnyx-activity";

// Telnyx messaging profile webhook: https://highlanderrei.com/api/telnyx/sms-webhook
// A reply to one of our Telnyx numbers is noted on the sender's GHL contact (created if GHL doesn't have them)
// and lands in the Inbox and the header bell.
// A listing agent answering a Facebook permission text also moves that deal on (Deals page).
// Anyone else texting the Facebook deals number, (480) 919-2344, is a buyer: a "Facebook Post Lead"
// card in the Buyers pipeline and a row in the Deals page's Inquiries.
// Needs TELNYX_PUBLIC_KEY (Telnyx > Keys & Credentials > Public Key) to check Telnyx's signature.
// The repo is public: nothing here logs message contents or phone numbers.

export async function POST(request: Request) {
  const publicKey = process.env.TELNYX_PUBLIC_KEY;
  if (!publicKey) return NextResponse.json({ error: "Add TELNYX_PUBLIC_KEY to Highlander's Vercel settings." }, { status: 503 });

  const rawBody = await request.text();
  if (!verifyTelnyx(rawBody, request.headers.get("telnyx-signature-ed25519"), request.headers.get("telnyx-timestamp"), publicKey)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let body: unknown = null;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Bad JSON." }, { status: 400 });
  }

  const reply = inboundText(body);
  let agent = false;
  let buyer = false;
  if (reply) {
    try {
      agent = !!(await recordAgentReply(reply.from, reply.text));
    } catch (e) {
      console.error("telnyx sms-webhook: couldn't read agent permission reply", e instanceof Error ? e.message : "unknown error");
    }
  }
  if (reply && !agent) {
    try {
      buyer = await recordBuyerText(reply);
    } catch (e) {
      console.error("telnyx sms-webhook: couldn't log Facebook buyer text", e instanceof Error ? e.message : "unknown error");
    }
  }
  // A buyer's text was already noted in GHL with its deal.
  if (reply && !buyer && ghlConfig()) {
    try {
      const contactId = (await findContact(reply.from, null)) ?? (await upsertContact({ name: "", phone: reply.from, source: "Telnyx text reply" }));
      await Promise.all([
        addContactNote(contactId, replyNote(reply)),
        addTags(contactId, ["telnyx reply"]).catch(() => null),
        // In the Inbox (and the bell) on the board for the number they texted.
        logTelnyxText({ contactId, name: "", from: reply.from, to: reply.to, text: reply.text, media: reply.media, messageId: reply.id }),
      ]);
    } catch (e) {
      // Answer 200 anyway: a retry would only add the same note twice once GHL recovers.
      console.error("telnyx sms-webhook: couldn't log reply in GHL", e instanceof Error ? e.message : "unknown error");
    }
  }

  return NextResponse.json({ ok: true });
}
