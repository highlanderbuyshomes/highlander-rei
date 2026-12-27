"use server";

import { requireUser } from "@/lib/session";
import { ghl, ghlConfig } from "@/lib/hub/ghl";
import { myDialer, myDialerConfigured } from "@/lib/hub/my-dialer";
import { swr } from "@/lib/hub/swr";

export type CallLines = {
  /** The GHL sub-account's phone number (calls placed in LeadConnector ring from it). */
  ghl: string | null;
  /** The Telnyx number My Dialer calls from; null when My Dialer isn't connected. */
  telnyx: { number: string | null; cellReady: boolean; error?: string } | null;
};

async function ghlNumber(): Promise<string | null> {
  const cfg = ghlConfig();
  if (!cfg) return null;
  const { value } = await swr(
    "ghl-location-phone",
    3600_000,
    24 * 3600_000,
    async () => (await ghl<{ location?: { phone?: string | null } }>(`/locations/${cfg.locationId}`)).location?.phone || null,
  );
  return value;
}

/** The two numbers a call can go out on, for the "Call from" picker. */
export async function callLines(): Promise<CallLines> {
  const { userId } = await requireUser();
  const [ghlNum, me] = await Promise.all([
    ghlNumber().catch(() => null),
    myDialerConfigured()
      ? myDialer<{ hasForwardingPhone: boolean; fromNumber: string | null }>(userId, "/api/users/me").catch((e: Error) => ({ error: e.message }))
      : Promise.resolve(null),
  ]);
  return {
    ghl: ghlNum,
    telnyx: !me ? null : "error" in me ? { number: null, cellReady: false, error: me.error } : { number: me.fromNumber, cellReady: me.hasForwardingPhone },
  };
}

/** Calls `to` from this user's Telnyx number; once they answer, Telnyx rings the user's cell and bridges. */
export async function telnyxCall(to: string): Promise<{ callId: string } | { error: string }> {
  const { userId } = await requireUser();
  if (!myDialerConfigured()) return { error: "My Dialer isn't connected." };
  const res = await myDialer<{ callId: string }>(userId, "/api/calls/adhoc", { method: "POST", body: { to } }).catch((e: Error) => ({ error: e.message }));
  return "error" in res ? { error: res.error } : { callId: res.callId };
}

export async function telnyxHangup(callId: string): Promise<{ ok: true } | { error: string }> {
  const { userId } = await requireUser();
  const res = await myDialer<{ ok: true }>(userId, `/api/calls/adhoc/${encodeURIComponent(callId)}/hangup`, { method: "POST" }).catch((e: Error) => ({ error: e.message }));
  return "error" in res ? { error: res.error } : { ok: true };
}
