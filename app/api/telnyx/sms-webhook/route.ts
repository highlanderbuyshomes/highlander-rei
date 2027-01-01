import { NextResponse, after } from "next/server";
import { alertText } from "@/lib/hub/alerts";
import { ownerCell } from "@/lib/hub/owner-cell";
import { isOwner } from "@/lib/hub/text-forward-format";
import { addContactNote, addTags, ghlConfig, upsertContact } from "@/lib/hub/ghl";
import { findContact } from "@/lib/hub/ghl-pipeline";
import { inboundText, replyNote, verifyTelnyx } from "@/lib/hub/telnyx-inbound";
import { recordAgentReply } from "@/lib/fb-deals/permission";
import { recordBuyerText } from "@/lib/fb-deals/buyer-text";
import { isStartText, isStopText, optIn, optOut } from "@/lib/hub/sms-optout";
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

  // The owner tapping Reply on a forwarded text: it isn't a lead, a buyer or an agent, so don't make a GHL
  // contact, buyer card or Inbox thread for his own cell. (It doesn't reach the original sender either:
  // replies go from Highlander's Inbox.)
  if (reply && isOwner(reply.from, await ownerCell().catch(() => null))) return NextResponse.json({ ok: true });

  // STOP / START: remember it, tag them in GHL, and don't treat it as a lead or an agent's answer.
  // Telnyx sends the carrier's opt-out confirmation itself.
  if (reply && (isStopText(reply.text) || isStartText(reply.text))) {
    const stop = isStopText(reply.text);
    try {
      await (stop ? optOut(reply.from) : optIn(reply.from));
      if (ghlConfig()) {
        const contactId = await findContact(reply.from, null);
        if (contactId) {
          await Promise.all([
            addContactNote(contactId, stop ? `Replied "${reply.text.trim()}" to ${reply.to}: opted out of texts.` : `Replied "${reply.text.trim()}" to ${reply.to}: opted back in to texts.`),
            stop ? addTags(contactId, ["sms opt-out"]).catch(() => null) : null,
          ]);
        }
      }
    } catch (e) {
      console.error("telnyx sms-webhook: couldn't record opt-out", e instanceof Error ? e.message : "unknown error");
    }
    return NextResponse.json({ ok: true });
  }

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
  // The thread's contact, when the Inbox branch below finds one: the forwarded text and the push open it.
  let alertContactId: string | null = null;
  // A buyer's text was already noted in GHL with its deal.
  if (reply && !buyer) {
    let contactId: string | null = null;
    if (ghlConfig()) {
      try {
        contactId = (await findContact(reply.from, null)) ?? (await upsertContact({ name: "", phone: reply.from, source: "Telnyx text reply" }));
        await Promise.all([
          addContactNote(contactId, replyNote(reply)),
          addTags(contactId, ["telnyx reply"]).catch(() => null),
        ]);
      } catch (e) {
        // Answer 200 anyway: a retry would only add the same note twice once GHL recovers.
        console.error("telnyx sms-webhook: couldn't log reply in GHL", e instanceof Error ? e.message : "unknown error");
      }
    }
    try {
      // In the Inbox (and the bell) on the board for the number they texted, with that line stored.
      await logTelnyxText({ contactId, name: "", from: reply.from, to: reply.to, text: reply.text, media: reply.media, messageId: reply.id });
    } catch (e) {
      console.error("telnyx sms-webhook: couldn't log reply locally", e instanceof Error ? e.message : "unknown error");
    }
    alertContactId = contactId;
  }

  // Every text (buyer, agent or Inbox reply; STOP / START returned above) goes on to the owner's cell and
  // pops up as a phone alert, after the response so Telnyx isn't kept waiting.
  if (reply) {
    const m = { from: reply.from, to: reply.to, text: reply.text, media: reply.media, contactId: alertContactId, name: null, messageId: reply.id };
    after(() => alertText(m));
  }

  return NextResponse.json({ ok: true });
}
