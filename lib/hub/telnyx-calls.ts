import "server-only";
import { encodeCallState } from "./telnyx-inbound";

/**
 * Calls placed straight from Highlander's own Telnyx account (no My Dialer): Telnyx dials the contact from the
 * number picked, and when they answer, /api/telnyx/call-webhook transfers them to the caller's cell.
 * Needs TELNYX_API_KEY and TELNYX_CONNECTION_ID (a Call Control application on the same Telnyx account).
 */
const TELNYX = "https://api.telnyx.com/v2";
export const telnyxVoiceReady = () => Boolean(process.env.TELNYX_API_KEY && process.env.TELNYX_CONNECTION_ID);

type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

async function post<T>(path: string, body: unknown): Promise<Result<{ data: T }>> {
  try {
    const res = await fetch(`${TELNYX}${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.TELNYX_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const j = (await res.json().catch(() => ({}))) as { data?: T; errors?: { detail?: string; title?: string }[] };
    if (!res.ok) return { ok: false, error: j.errors?.[0]?.detail || j.errors?.[0]?.title || `Telnyx error ${res.status}` };
    return { ok: true, data: j.data as T };
  } catch {
    return { ok: false, error: "Couldn't reach Telnyx. Try again." };
  }
}

/** Dials `to` from `from`; `cell` rings once they answer. Events go to `webhookUrl`. */
export async function startCall(input: { to: string; from: string; cell: string; webhookUrl: string }): Promise<Result<{ callControlId: string }>> {
  if (!telnyxVoiceReady()) return { ok: false, error: "Add TELNYX_API_KEY and TELNYX_CONNECTION_ID to Highlander's Vercel settings to call from Telnyx." };
  const r = await post<{ call_control_id?: string }>("/calls", {
    connection_id: process.env.TELNYX_CONNECTION_ID,
    to: input.to,
    from: input.from,
    webhook_url: input.webhookUrl,
    client_state: encodeCallState({ k: "hlr", cell: input.cell, from: input.from }),
  });
  if (!r.ok) return r;
  return r.data?.call_control_id ? { ok: true, callControlId: r.data.call_control_id } : { ok: false, error: "Telnyx didn't start the call." };
}

/** Rings the caller's cell and bridges it to the answered call. */
export async function transferToCell(callControlId: string, cell: string, from: string) {
  return post(`/calls/${encodeURIComponent(callControlId)}/actions/transfer`, { to: cell, from, early_media: true, timeout_secs: 25 });
}

export async function hangupCall(callControlId: string) {
  return post(`/calls/${encodeURIComponent(callControlId)}/actions/hangup`, {});
}
