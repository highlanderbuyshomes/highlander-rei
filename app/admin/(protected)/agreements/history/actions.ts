"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { kindFor, startFollowUp, stopFollowUp } from "@/lib/offers/followup";

/** Starts an offer's follow-up emails from the beginning (day 1 is the next business-hours run after a day). */
export async function startOfferFollowUp(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const a = await prisma.agreement.findUnique({ where: { id }, select: { type: true } });
  if (!a || a.type === "listing") return;
  await startFollowUp(id, kindFor(a.type));
  revalidatePath("/admin/agreements/history");
}

export async function stopOfferFollowUp(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  await stopFollowUp(id, "Stopped by hand");
  revalidatePath("/admin/agreements/history");
}
