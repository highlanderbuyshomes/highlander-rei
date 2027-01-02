"use server";

import { headers } from "next/headers";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { textLines } from "@/lib/hub/text-lines";
import { numberKey, type NumberRole } from "@/lib/hub/number-roles";
import { hangupCall, startCall, telnyxVoiceReady } from "@/lib/hub/telnyx-calls";
import { loadRouting } from "@/lib/hub/call-routing-store";
import { getCallStatus, type CallStatus } from "@/lib/hub/call-status";

/** A number a call can go out on: a GHL number (opens the contact in GHL) or a Telnyx number (Highlander places the call). */
export type CallNumber = { id: string; via: "ghl" | "telnyx"; number: string; label: string; role: NumberRole | null; blocked?: string };
/** `drops`: voicemail drops to leave when a machine answers a Telnyx call (Settings → Phone Numbers). */
export type CallLines = { numbers: CallNumber[]; cell: string | null; drops: { id: string; name: string }[] };

const e164 = (v: string) => {
  const d = v.replace(/\D/g, "");
  return d.length === 10 ? `+1${d}` : d.length === 11 && d.startsWith("1") ? `+${d}` : v.startsWith("+") && d.length >= 10 ? `+${d}` : null;
};

/** Every number to call from, with why a Telnyx one can't be used yet. */
export async function callLines(): Promise<CallLines> {
  const { userId } = await requireUser();
  const [lines, me, routing] = await Promise.all([
    textLines().catch(() => []),
    prisma.adminUser.findUnique({ where: { id: userId }, select: { forwardingPhone: true } }),
    loadRouting().catch(() => null),
  ]);
  const cell = me?.forwardingPhone ?? null;
  const voice = telnyxVoiceReady();
  return {
    cell,
    drops: (routing?.drops ?? []).map((d) => ({ id: d.id, name: d.name })),
    numbers: lines.map((l) => ({
      id: l.id,
      via: l.via,
      number: l.number,
      label: l.label,
      role: l.role,
      ...(l.via === "telnyx" && !voice
        ? { blocked: "Add TELNYX_CONNECTION_ID to Highlander's Vercel settings to call from Telnyx." }
        : l.via === "telnyx" && !cell
          ? { blocked: "Add your cell in Settings → Phone Numbers: Telnyx rings it once they answer." }
          : {}),
    })),
  };
}

/**
 * Calls `to` from one of our Telnyx numbers; once they answer, Telnyx rings this user's cell and bridges.
 * With `drop`, a machine answering gets that voicemail drop after the beep instead.
 */
export async function telnyxCall(to: string, from: string, drop: string | null = null): Promise<{ callId: string } | { error: string }> {
  const { userId } = await requireUser();
  const dest = e164(to);
  if (!dest) return { error: "No valid phone number for this contact." };
  const [lines, me] = await Promise.all([textLines().catch(() => []), prisma.adminUser.findUnique({ where: { id: userId }, select: { forwardingPhone: true } })]);
  const line = lines.find((l) => l.via === "telnyx" && numberKey(l.number) === numberKey(from));
  if (!line) return { error: "That number isn't on Highlander's Telnyx account." };
  const cell = me?.forwardingPhone && e164(me.forwardingPhone);
  if (!cell) return { error: "Add your cell in Settings → Phone Numbers first." };
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return { error: "Couldn't work out Highlander's address." };
  const dropId = drop && (await loadRouting().catch(() => null))?.drops.some((d) => d.id === drop) ? drop : null;
  const r = await startCall({ to: dest, from: line.number, cell, webhookUrl: `https://${host}/api/telnyx/call-webhook`, drop: dropId });
  return r.ok ? { callId: r.callControlId } : { error: r.error };
}

/** Where a Telnyx call is (person or machine, voicemail left, ended), for the call window. */
export async function telnyxCallStatus(callId: string): Promise<CallStatus | null> {
  await requireUser();
  return getCallStatus(callId);
}

export async function telnyxHangup(callId: string): Promise<{ ok: true } | { error: string }> {
  await requireUser();
  const r = await hangupCall(callId);
  return r.ok ? { ok: true } : { error: r.error };
}
