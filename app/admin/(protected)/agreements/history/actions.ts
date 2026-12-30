"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import type { Prisma } from "@prisma/client";
import { kindFor, loadFollowUps, saveFollowUps, startFollowUp, stopFollowUp } from "@/lib/offers/followup";
import { DEAL_LABELS, isDealStatus } from "@/lib/offers/offer-status";
import { loadListingWatch, saveListingWatch } from "@/lib/offers/listing-store";
import { runListingWatch } from "@/lib/offers/listing-watch";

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

/** Deletes an offer (the agreement, its signers, and its follow-up emails) from Dashboard or Offer History. */
export async function deleteOffer(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await prisma.agreement.deleteMany({ where: { id } });
  const all = await loadFollowUps();
  if (all[id]) {
    delete all[id];
    await saveFollowUps(all);
  }
  revalidatePath("/admin/agreements/history");
  revalidatePath("/admin/agreements/dashboard");
  revalidatePath("/admin/agreements");
}

const refresh = () => {
  revalidatePath("/admin/agreements/history");
  revalidatePath("/admin/agreements/dashboard");
};

/** Sets an offer's deal status (Offer made / Under contract / Deal assigned / Closed). Past Offer made, follow-ups stop. */
export async function setDealStatus(id: string, status: string) {
  await requireAdmin();
  if (!isDealStatus(status)) throw new Error("Invalid deal status");
  const a = await prisma.agreement.findUnique({ where: { id }, select: { customFields: true } });
  if (!a) return;
  const cf = a.customFields && typeof a.customFields === "object" && !Array.isArray(a.customFields) ? (a.customFields as Record<string, unknown>) : {};
  await prisma.agreement.update({ where: { id }, data: { customFields: { ...cf, dealStatus: status } as Prisma.InputJsonObject } });
  if (status !== "offer_made") {
    const all = await loadFollowUps();
    if (all[id] && !all[id].stoppedAt) await stopFollowUp(id, `Deal is ${DEAL_LABELS[status].toLowerCase()}`);
  }
  refresh();
}

/** Checks every on-market offer's listing in the MLS now, instead of waiting for the hourly check. */
export async function checkListingsNow() {
  await requireAdmin();
  await runListingWatch();
  refresh();
}

/** Clears an offer's "Back on market" flag once it's been looked at. */
export async function dismissBackOnMarket(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const all = await loadListingWatch();
  const w = all[id];
  if (!w?.backOnMarket) return;
  all[id] = { ...w, backOnMarket: { ...w.backOnMarket, dismissedAt: new Date().toISOString() } };
  await saveListingWatch(all);
  refresh();
}
