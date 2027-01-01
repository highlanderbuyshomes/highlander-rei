import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { ensurePushTable } from "@/lib/hub/push";
import { parseSubscription } from "@/lib/hub/push-subscription";

/** Saves this device for push alerts (Settings → Phone Numbers → Turn on phone alerts). Admins only. */
export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session || session.role !== "admin") return NextResponse.json({ error: "Sign in as an admin." }, { status: 401 });
  const sub = parseSubscription(await request.json().catch(() => null));
  if (!sub) return NextResponse.json({ error: "That isn't a push subscription." }, { status: 400 });
  const userAgent = request.headers.get("user-agent")?.slice(0, 300) ?? null;
  try {
    await ensurePushTable();
    await prisma.pushSubscription.upsert({
      where: { endpoint: sub.endpoint },
      create: { ...sub, adminUserId: session.userId, userAgent },
      update: { p256dh: sub.p256dh, auth: sub.auth, adminUserId: session.userId, userAgent },
    });
  } catch (e) {
    console.error("push subscribe:", e instanceof Error ? e.message : "unknown error");
    return NextResponse.json({ error: "Couldn't save this device. Try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
