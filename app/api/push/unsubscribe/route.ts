import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { ensurePushTable } from "@/lib/hub/push";

/** Stops push alerts on this device. */
export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { endpoint?: unknown } | null;
  const endpoint = typeof body?.endpoint === "string" ? body.endpoint : "";
  if (!endpoint) return NextResponse.json({ error: "Missing endpoint." }, { status: 400 });
  try {
    await ensurePushTable();
    await prisma.pushSubscription.deleteMany({ where: { endpoint, adminUserId: session.userId } });
  } catch (e) {
    console.error("push unsubscribe:", e instanceof Error ? e.message : "unknown error");
    return NextResponse.json({ error: "Couldn't turn alerts off. Try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
