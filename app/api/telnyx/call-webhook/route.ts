import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { kvGet, kvSet } from "@/lib/hub/db";
import { addContactNote, addTags, ghlConfig, upsertContact } from "@/lib/hub/ghl";
import { findContact } from "@/lib/hub/ghl-pipeline";
import { callEvent, verifyTelnyx, type CallEvent } from "@/lib/hub/telnyx-inbound";
import { answerCall, hangupCall, speak, spokenNumber, transferToCell } from "@/lib/hub/telnyx-calls";
import { logMissedCall } from "@/lib/hub/telnyx-activity";
import { addToNewLead } from "@/lib/hub/ghl-pipeline";
import { FB_LEAD_SOURCE, toFbNumber } from "@/lib/fb-deals/model";

// Call Control events for Highlander's Telnyx numbers. The Call Control application's webhook points here,
// and calls Highlander places set it as their webhook_url (lib/hub/telnyx-calls.ts).
// - Dialer calls (state hlr): once the contact answers, ring the caller's cell and bridge.
// - Test calls (state test): say which line it is, then hang up.
// - Someone calling one of our numbers: answer, ring the owner's cell for 20 seconds, and if nobody picks
//   up, tell the caller we'll call back and log a missed call (Inbox, bell, GHL note).
// Signature checked with TELNYX_PUBLIC_KEY. The repo is public: nothing here logs numbers.

const bridgedKey = (a: string) => `telnyx_bridged:${a}`;

/** Whose cell an incoming call rings: the first admin with a cell saved in Settings → Phone Numbers. */
async function ownerCell() {
  const u = await prisma.adminUser.findFirst({ where: { role: "admin", forwardingPhone: { not: null } }, orderBy: { createdAt: "asc" }, select: { forwardingPhone: true } });
  const d = (u?.forwardingPhone ?? "").replace(/\D/g, "");
  return d.length === 10 ? `+1${d}` : d.length === 11 && d.startsWith("1") ? `+${d}` : null;
}

async function missed(caller: string, line: string | null, sessionId: string) {
  let contactId: string | null = null;
  const fb = toFbNumber(line);
  if (ghlConfig()) {
    try {
      contactId = (await findContact(caller, null)) ?? (await upsertContact({ name: "", phone: caller, source: fb ? FB_LEAD_SOURCE : "Telnyx missed call" }));
    } catch (e) {
      console.error("telnyx call-webhook: couldn't find the caller in GHL", e instanceof Error ? e.message : "unknown error");
    }
  }
  const note = await logMissedCall({ contactId, name: "", from: caller, to: line, sessionId, card: !fb });
  if (contactId) {
    await Promise.all([
      addContactNote(contactId, note).catch(() => null),
      addTags(contactId, fb ? ["missed call", "buyer", "facebook deal"] : ["missed call"]).catch(() => null),
      fb ? addToNewLead(contactId, caller, FB_LEAD_SOURCE).catch(() => null) : null,
    ]);
  }
}

async function handle(ev: CallEvent) {
  const st = ev.state;
  if (st?.k === "hlr") {
    if (ev.type !== "call.answered") return;
    const r = await transferToCell(ev.callControlId, st.cell, st.from);
    if (!r.ok) {
      console.error("telnyx call-webhook: transfer failed", r.error);
      await hangupCall(ev.callControlId);
    }
    return;
  }

  if (st?.k === "test") {
    if (ev.type === "call.answered") await speak(ev.callControlId, `This is a Highlander test call from ${spokenNumber(st.from)}. This line is connected. Goodbye.`);
    if (ev.type === "call.speak.ended") await hangupCall(ev.callControlId);
    return;
  }

  // The leg ringing the owner's cell for an incoming call.
  if (st?.k === "ring") {
    if (ev.type === "call.bridged") await kvSet(bridgedKey(st.a), Date.now());
    if (ev.type === "call.hangup") {
      const answered = await kvGet<number>(bridgedKey(st.a)).catch(() => null);
      if (answered) return;
      await missed(st.caller, st.line, ev.sessionId ?? st.a);
      // Still on the line: say so and hang up. (If they already hung up this just fails quietly.)
      const s = await speak(st.a, "Sorry we missed your call. We'll call you right back. Goodbye.");
      if (!s.ok) await hangupCall(st.a);
    }
    return;
  }

  // Someone calling one of our numbers (no state: Telnyx started this call, not us).
  if (!st && ev.direction === "incoming") {
    if (ev.type === "call.initiated") await answerCall(ev.callControlId);
    if (ev.type === "call.answered") {
      const cell = await ownerCell();
      const caller = ev.from ?? "";
      const ring = cell && caller ? await transferToCell(ev.callControlId, cell, caller, { k: "ring", a: ev.callControlId, caller, line: ev.to ?? "" }) : null;
      if (!ring?.ok) {
        if (caller) await missed(caller, ev.to, ev.sessionId ?? ev.callControlId);
        const s = await speak(ev.callControlId, "Sorry we missed your call. We'll call you right back. Goodbye.");
        if (!s.ok) await hangupCall(ev.callControlId);
      }
    }
    // Our goodbye finished: end the caller's leg.
    if (ev.type === "call.speak.ended") await hangupCall(ev.callControlId);
  }
}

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
  const ev = callEvent(body);
  if (ev) {
    try {
      await handle(ev);
    } catch (e) {
      console.error("telnyx call-webhook:", ev.type, e instanceof Error ? e.message : "unknown error");
    }
  }
  return NextResponse.json({ ok: true });
}
