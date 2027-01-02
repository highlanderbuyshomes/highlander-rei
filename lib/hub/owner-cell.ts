import "server-only";
import { prisma } from "@/lib/prisma";
import { FB_DEALS_NUMBER } from "@/lib/fb-deals/model";
import { kvGet } from "./db";
import { e164 } from "./telnyx-line";

/** kv key: every active Highlander Telnyx number (E.164), written by setupTelnyxNumbers(). */
export const TELNYX_NUMBERS_KEY = "telnyx_numbers";

/** Where calls ring and texts forward: the first admin with a cell saved in Settings → Phone Numbers. */
export async function ownerUser(): Promise<{ id: string; cell: string | null } | null> {
  const u = await prisma.adminUser.findFirst({
    where: { role: "admin", forwardingPhone: { not: null } },
    orderBy: { createdAt: "asc" },
    select: { id: true, forwardingPhone: true },
  });
  return u ? { id: u.id, cell: e164(u.forwardingPhone) } : null;
}

export async function ownerCell(): Promise<string | null> {
  return (await ownerUser())?.cell ?? null;
}

/** Highlander's own lines, so texts between them (or tests) are never forwarded. */
export async function highlanderLines(): Promise<string[]> {
  const saved = await kvGet<string[]>(TELNYX_NUMBERS_KEY).catch(() => null);
  const all = [...(Array.isArray(saved) ? saved : []), FB_DEALS_NUMBER].map((n) => e164(n)).filter((n): n is string => Boolean(n));
  return [...new Set(all)];
}
