import "server-only";
import { kvGet, kvSet } from "./db";
import { CALL_ROUTING_KEY, cleanRouting, type CallRouting } from "./call-routing";

/** Settings → Phone Numbers → Calls & voicemail, from hub_kv (safe defaults when nothing is saved). */
export async function loadRouting(): Promise<CallRouting> {
  return cleanRouting(await kvGet<unknown>(CALL_ROUTING_KEY).catch(() => null));
}

export async function saveRouting(r: CallRouting) {
  await kvSet(CALL_ROUTING_KEY, cleanRouting(r));
}
