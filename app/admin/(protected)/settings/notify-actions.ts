"use server";

import { requireHubAdmin } from "@/lib/hub/auth";
import { kvSet } from "@/lib/hub/db";
import { parsePrefs, prefsKey, type NotifyPrefs } from "@/lib/hub/notify-prefs";

/** Settings → Notifications: saves the signed-in admin's choices (each tap saves). */
export async function saveNotifyPrefs(prefs: unknown): Promise<{ ok: true; prefs: NotifyPrefs } | { error: string }> {
  const me = await requireHubAdmin();
  const clean = parsePrefs(prefs);
  try {
    await kvSet(prefsKey(me.userId), clean);
    return { ok: true, prefs: clean };
  } catch {
    return { error: "Couldn't save. Try again." };
  }
}
