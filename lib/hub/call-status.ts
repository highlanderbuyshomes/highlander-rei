import "server-only";
import { kvGet, kvSet } from "./db";

/**
 * Where a Dialer call placed through Telnyx is, for the call window to show: listening (deciding person or
 * machine), connecting (ringing your cell), voicemail (waiting for the beep), leaving (the drop is playing),
 * left (drop finished), ended.
 */
export type CallStatus = "listening" | "connecting" | "voicemail" | "leaving" | "left" | "ended";
const key = (id: string) => `telnyx_call_status:${id}`;

export async function setCallStatus(id: string, status: CallStatus, opts: { keep?: CallStatus[] } = {}) {
  try {
    if (opts.keep?.length) {
      const cur = await kvGet<{ s: CallStatus }>(key(id));
      if (cur && opts.keep.includes(cur.s)) return;
    }
    await kvSet(key(id), { s: status, at: Date.now() });
  } catch {
    // Only the call window reads this; the call itself goes on.
  }
}

export async function getCallStatus(id: string): Promise<CallStatus | null> {
  return (await kvGet<{ s: CallStatus }>(key(id)).catch(() => null))?.s ?? null;
}
