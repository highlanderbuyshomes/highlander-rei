import { NextResponse, after } from "next/server";
import { claimOnce, kvGet, kvSet } from "@/lib/hub/db";
import { ownerCell } from "@/lib/hub/owner-cell";
import { addContactNote, addTags, ghlConfig, upsertContact } from "@/lib/hub/ghl";
import { findContact } from "@/lib/hub/ghl-pipeline";
import { callEvent, verifyTelnyx, type CallEvent } from "@/lib/hub/telnyx-inbound";
import { answerCall, hangupCall, recordVoicemail, say, speak, spokenNumber, transferToCell } from "@/lib/hub/telnyx-calls";
import { logMissedCall, logVoicemail } from "@/lib/hub/telnyx-activity";
import { alertMissedCall, alertVoicemail } from "@/lib/hub/alerts";
import { ringChain } from "@/lib/hub/call-routing";
import { loadRouting } from "@/lib/hub/call-routing-store";
import { keepRecording } from "@/lib/hub/voicemail-store";
import { setCallStatus } from "@/lib/hub/call-status";
import { addToNewLead } from "@/lib/hub/ghl-pipeline";
import { FB_LEAD_SOURCE, toFbNumber } from "@/lib/fb-deals/model";

// Call Control events for Highlander's Telnyx numbers. The Call Control application's webhook points here,
// and calls Highlander places set it as their webhook_url (lib/hub/telnyx-calls.ts).
// - Dialer calls (state hlr): once the contact answers, ring the caller's cell and bridge.
//   With a voicemail drop picked, Telnyx listens first: a person is connected, a machine gets the drop after the beep.
// - Test calls (state test): say which line it is, then hang up.
// - Someone calling one of our numbers: answer, then ring the owner's cell and each forwarding number in turn
//   (Settings → Phone Numbers). If nobody picks up, log a missed call (Inbox, bell, GHL note) and play the
//   voicemail greeting and record a message, or say we'll call back when voicemail is off.
// Signature checked with TELNYX_PUBLIC_KEY. The repo is public: nothing here logs numbers.

const bridgedKey = (a: string) => `telnyx_bridged:${a}`;
const GOODBYE = "Sorry we missed your call. We'll call you right back. Goodbye.";

/** Contact for a phone in GHL, or null (never throws). */
async function contactFor(phone: string, create: string | null = null): Promise<string | null> {
  if (!ghlConfig() || !phone) return null;
  try {
    return (await findContact(phone, null)) ?? (create ? await upsertContact({ name: "", phone, source: create }) : null);
  } catch {
    return null;
  }
}

/** Nobody picked up: log the missed call, then the voicemail greeting (recording after it) or a goodbye. */
async function noAnswer(a: string, caller: string, line: string, sessionId: string) {
  if (caller) await missed(caller, line || null, sessionId);
  const { voicemail } = await loadRouting();
  if (voicemail.on && caller) {
    const r = await say(a, { text: voicemail.greeting, audioUrl: voicemail.audioUrl }, { k: "vm", a, caller, line });
    if (r.ok) return;
  }
  const s = await speak(a, GOODBYE);
  if (!s.ok) await hangupCall(a);
}

async function missed(caller: string, line: string | null, sessionId: string) {
  const fb = toFbNumber(line);
  const contactId = await contactFor(caller, fb ? FB_LEAD_SOURCE : "Telnyx missed call");
  const note = await logMissedCall({ contactId, name: "", from: caller, to: line, sessionId, card: !fb });
  // After the response, so the caller hears the goodbye without waiting on the push.
  after(() => alertMissedCall({ from: caller, line, contactId }));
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
    const id = ev.callControlId;
    const connect = async () => {
      await setCallStatus(id, "connecting");
      const r = await transferToCell(id, st.cell, st.from);
      if (!r.ok) {
        console.error("telnyx call-webhook: transfer failed", r.error);
        await hangupCall(id);
      }
    };
    if (ev.type === "call.answered") {
      // With a voicemail drop, wait to hear whether a person or a machine picked up.
      if (st.drop) await setCallStatus(id, "listening");
      else await connect();
    }
    if (ev.type === "call.machine.detection.ended" && st.drop) {
      if (ev.result === "machine") await setCallStatus(id, "voicemail");
      else await connect();
    }
    if (ev.type === "call.machine.greeting.ended" && st.drop) {
      const drop = (await loadRouting()).drops.find((d) => d.id === st.drop);
      if (!drop) return void (await hangupCall(id));
      await setCallStatus(id, "leaving");
      const r = await say(id, drop, { k: "drop", from: st.from, d: drop.id });
      if (!r.ok) await hangupCall(id);
    }
    if (ev.type === "call.hangup") await setCallStatus(id, "ended", { keep: ["left"] });
    return;
  }

  // A dialer call that reached voicemail: the drop finished playing, so hang up and note it on the contact.
  if (st?.k === "drop") {
    if (ev.type === "call.speak.ended" || ev.type === "call.playback.ended") {
      await setCallStatus(ev.callControlId, "left");
      await hangupCall(ev.callControlId);
      const to = ev.to ?? "";
      after(async () => {
        const name = (await loadRouting()).drops.find((d) => d.id === st.d)?.name ?? "Voicemail drop";
        const contactId = await contactFor(to);
        if (contactId) await addContactNote(contactId, `Voicemail drop left: ${name} (from ${st.from})`).catch(() => null);
      });
    }
    return;
  }

  // Their call, on voicemail: record after the greeting; keep the recording once Telnyx saves it.
  if (st?.k === "vm") {
    if (ev.type === "call.speak.ended" || ev.type === "call.playback.ended") {
      const r = await recordVoicemail(st.a, st);
      if (!r.ok) await hangupCall(st.a);
    }
    if (ev.type === "call.recording.saved" && ev.recordingUrl) {
      const session = ev.sessionId ?? st.a;
      if (!(await claimOnce(`telnyx_vm:${session}`))) return;
      const [url, contactId] = await Promise.all([keepRecording(ev.recordingUrl, session), contactFor(st.caller)]);
      const note = await logVoicemail({ contactId, from: st.caller, to: st.line, sessionId: session, url, secs: ev.recordingSecs });
      after(() => alertVoicemail({ from: st.caller, line: st.line, contactId, secs: ev.recordingSecs }));
      if (contactId) await addContactNote(contactId, note).catch(() => null);
      await hangupCall(st.a);
    }
    return;
  }

  if (st?.k === "test") {
    if (ev.type === "call.answered") await speak(ev.callControlId, `This is a Highlander test call from ${spokenNumber(st.from)}. This line is connected. Goodbye.`);
    if (ev.type === "call.speak.ended") await hangupCall(ev.callControlId);
    return;
  }

  // The leg ringing one of our phones for an incoming call; unanswered, the next number in order rings.
  if (st?.k === "ring") {
    if (ev.type === "call.bridged") await kvSet(bridgedKey(st.a), Date.now());
    if (ev.type === "call.hangup") {
      const answered = await kvGet<number>(bridgedKey(st.a)).catch(() => null);
      if (answered) return;
      const routing = await loadRouting();
      const chain = ringChain(await ownerCell().catch(() => null), routing.forward);
      const next = (st.i ?? 0) + 1;
      if (chain[next]) {
        const r = await transferToCell(st.a, chain[next], st.caller, { ...st, i: next }, routing.ringSecs);
        if (r.ok) return;
      }
      // Still on the line: voicemail or goodbye. (If they already hung up this just fails quietly.)
      await noAnswer(st.a, st.caller, st.line, ev.sessionId ?? st.a);
    }
    return;
  }

  // Someone calling one of our numbers (no state: Telnyx started this call, not us).
  if (!st && ev.direction === "incoming") {
    if (ev.type === "call.initiated") await answerCall(ev.callControlId);
    if (ev.type === "call.answered") {
      const routing = await loadRouting();
      const chain = ringChain(await ownerCell().catch(() => null), routing.forward);
      const caller = ev.from ?? "";
      const line = ev.to ?? "";
      const ring = chain[0] && caller ? await transferToCell(ev.callControlId, chain[0], caller, { k: "ring", a: ev.callControlId, caller, line, i: 0 }, routing.ringSecs) : null;
      if (!ring?.ok) await noAnswer(ev.callControlId, caller, line, ev.sessionId ?? ev.callControlId);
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
