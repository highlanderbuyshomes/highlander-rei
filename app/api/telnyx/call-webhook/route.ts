import { NextResponse } from "next/server";
import { callEvent, verifyTelnyx } from "@/lib/hub/telnyx-inbound";
import { hangupCall, transferToCell } from "@/lib/hub/telnyx-calls";

// Call Control events for calls Highlander places (lib/hub/telnyx-calls.ts sets this as each call's webhook_url).
// Answered: ring the caller's cell and bridge. Transfer fails: hang up so the contact isn't left on dead air.
// Signature checked with TELNYX_PUBLIC_KEY. The repo is public: nothing here logs numbers.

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
  if (ev?.state && ev.type === "call.answered") {
    const r = await transferToCell(ev.callControlId, ev.state.cell, ev.state.from);
    if (!r.ok) {
      console.error("telnyx call-webhook: transfer failed", r.error);
      await hangupCall(ev.callControlId);
    }
  }
  return NextResponse.json({ ok: true });
}
