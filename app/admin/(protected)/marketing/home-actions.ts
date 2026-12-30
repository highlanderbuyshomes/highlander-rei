"use server";

import { revalidatePath } from "next/cache";
import { requireHubAdmin } from "@/lib/hub/auth";
import { buyerRecord, homeLink } from "@/lib/homes/portal";
import { sendHomeLink } from "@/lib/homes/send";
import { ensureBuyer, getBuyer, saveBuyer, type AlertFrequency } from "@/lib/homes/store";

const PATH = "/admin/marketing";

/** The buyer's private page link (made the first time). */
export async function homePortalLink(buyerId: string): Promise<{ link: string } | { error: string }> {
  await requireHubAdmin();
  const rec = await buyerRecord(buyerId);
  if (!rec) return { error: "That buyer isn't on the Buyers pipeline." };
  const b = await ensureBuyer({ id: rec.id, name: rec.name, email: rec.email ?? "", phone: rec.phone ?? "" });
  revalidatePath(PATH);
  return { link: homeLink(b) };
}

/** Email the buyer their homes; with `testTo`, send the same email to that address instead, marked as a test. */
export async function emailHomes(buyerId: string, testTo?: string) {
  await requireHubAdmin();
  const r = await sendHomeLink(buyerId, testTo?.trim() || undefined);
  revalidatePath(PATH);
  return r;
}

export async function setHomeAlerts(buyerId: string, alerts: AlertFrequency): Promise<{ ok: true } | { error: string }> {
  await requireHubAdmin();
  if (!["instant", "daily", "off"].includes(alerts)) return { error: "Unknown alert setting." };
  const rec = await buyerRecord(buyerId);
  if (!rec) return { error: "That buyer isn't on the Buyers pipeline." };
  if (alerts !== "off" && !rec.email) return { error: "Add an email for this buyer first." };
  const b = (await getBuyer(buyerId)) ?? (await ensureBuyer({ id: rec.id, name: rec.name, email: rec.email ?? "", phone: rec.phone ?? "" }));
  b.alerts = alerts;
  await saveBuyer(b);
  revalidatePath(PATH);
  return { ok: true };
}
