import "server-only";
import { sendNotification, setVapidDetails } from "web-push";
import { prisma } from "@/lib/prisma";
import { kvGetMany, sql } from "./db";
import { allows, parsePrefs, prefsKey, type NotifyKind } from "./notify-prefs";

// Web push to the phones and browsers that turned on alerts (Settings → Notifications). VAPID keys live in
// Highlander's Vercel env; without them every call is a quiet no-op. Nothing here logs numbers or texts.

export type PushAlert = { title: string; body: string; url: string; tag?: string };
export type PushResult = { sent: number; removed: number };

const BODY_MAX = 120;

export function pushReady(): boolean {
  return Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT);
}

let table: Promise<void> | null = null;
/** Creates the PushSubscription table on first use (migrations aren't run on deploy; see prisma/migrations/20270101_push_subscriptions). */
export function ensurePushTable(): Promise<void> {
  if (!table) {
    table = (async () => {
      await sql`CREATE TABLE IF NOT EXISTS "PushSubscription" ("id" TEXT NOT NULL PRIMARY KEY, "adminUserId" TEXT NOT NULL REFERENCES "AdminUser"("id") ON DELETE CASCADE ON UPDATE CASCADE, "endpoint" TEXT NOT NULL, "p256dh" TEXT NOT NULL, "auth" TEXT NOT NULL, "userAgent" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "lastOkAt" TIMESTAMP(3))`;
      await sql`CREATE UNIQUE INDEX IF NOT EXISTS "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint")`;
      await sql`CREATE INDEX IF NOT EXISTS "PushSubscription_adminUserId_idx" ON "PushSubscription"("adminUserId")`;
    })().catch((e) => {
      table = null;
      throw e;
    });
  }
  return table;
}

const cut = (s: string) => (s.length > BODY_MAX ? `${s.slice(0, BODY_MAX - 1)}…` : s);

async function sendTo(where: object, alert: PushAlert, kind?: NotifyKind): Promise<PushResult> {
  const result: PushResult = { sent: 0, removed: 0 };
  if (!pushReady()) return result;
  try {
    await ensurePushTable();
    setVapidDetails(process.env.VAPID_SUBJECT!, process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
    const all = await prisma.pushSubscription.findMany({ where, select: { id: true, endpoint: true, p256dh: true, auth: true, adminUserId: true } });
    // Each admin's Settings → Notifications choices: drop devices of anyone who turned this kind off.
    const users = [...new Set(all.map((s) => s.adminUserId))];
    const saved = kind && users.length ? await kvGetMany<unknown>(users.map(prefsKey)).catch(() => ({}) as Record<string, unknown>) : {};
    const subs = all.filter((s) => allows(parsePrefs(saved[prefsKey(s.adminUserId)]), kind));
    const payload = JSON.stringify({ title: alert.title, body: cut(alert.body), url: alert.url, tag: alert.tag });
    const outcomes = await Promise.allSettled(
      subs.map((s) => sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400, urgency: "high" })),
    );
    await Promise.all(
      outcomes.map(async (o, i) => {
        const s = subs[i];
        if (o.status === "fulfilled") {
          result.sent++;
          await prisma.pushSubscription.update({ where: { endpoint: s.endpoint }, data: { lastOkAt: new Date() } }).catch(() => null);
          return;
        }
        const code = (o.reason as { statusCode?: number } | null)?.statusCode;
        // 404 / 410: the app was removed or alerts turned off on that device.
        if (code === 404 || code === 410) {
          result.removed++;
          await prisma.pushSubscription.delete({ where: { endpoint: s.endpoint } }).catch(() => null);
        } else {
          console.error("push: send failed", code ?? "no status");
        }
      }),
    );
  } catch (e) {
    console.error("push: couldn't send alerts", e instanceof Error ? e.message : "unknown error");
  }
  return result;
}

/** Push to every admin's devices, except admins who turned this kind off. Never throws. */
export function notifyAdmins(alert: PushAlert, kind?: NotifyKind): Promise<PushResult> {
  return sendTo({ adminUser: { role: "admin" } }, alert, kind);
}

/** Push to one user's devices (the Settings test alert). Never throws. */
export function notifyUser(adminUserId: string, alert: PushAlert): Promise<PushResult> {
  return sendTo({ adminUserId }, alert);
}
