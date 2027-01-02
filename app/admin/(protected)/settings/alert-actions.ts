"use server";

import { requireHubAdmin } from "@/lib/hub/auth";
import { notifyUser, pushReady } from "@/lib/hub/push";

/** Settings → Notifications → Send test alert: a push to every device the signed-in admin turned on. */
export async function sendTestAlert(): Promise<{ ok: true; sent: number } | { error: string }> {
  const me = await requireHubAdmin();
  if (!pushReady()) return { error: "Add the VAPID keys to Highlander's Vercel settings." };
  const r = await notifyUser(me.userId, { title: "Highlander test alert", body: "Phone alerts are working.", url: "/admin/settings?tab=notifications", tag: "test" });
  if (r.sent === 0) return { error: "No device got it. Turn on phone alerts on this device first." };
  return { ok: true, sent: r.sent };
}
