"use server";

import { revalidatePath } from "next/cache";
import { requireHubAdmin } from "@/lib/hub/auth";
import { textLines } from "@/lib/hub/text-lines";
import { buyerRecord, homeLink } from "@/lib/homes/portal";
import { sendHomeLink } from "@/lib/homes/send";
import { saveBuyBox } from "../pipeline/_ui/dialer-actions";
import type { BuyBox } from "../pipeline/_ui/dialer-shared";
import { ALERT_FREQUENCIES, channelsOf, ensureBuyer, getBuyer, homeAlertSettings, resetActivity, saveBuyer, saveHomeAlertSettings, type AlertChannel, type AlertFrequency } from "@/lib/homes/store";

const PATH = "/admin/marketing/homes";

async function portalFor(buyerId: string) {
  const rec = await buyerRecord(buyerId);
  if (!rec) return null;
  const b = (await getBuyer(buyerId)) ?? (await ensureBuyer({ id: rec.id, name: rec.name, email: rec.email ?? "", phone: rec.phone ?? "" }));
  return { rec, b };
}

/** The buyer's private page link (made the first time). */
export async function homePortalLink(buyerId: string): Promise<{ link: string } | { error: string }> {
  await requireHubAdmin();
  const p = await portalFor(buyerId);
  if (!p) return { error: "That buyer isn't on the Buyers pipeline." };
  revalidatePath(PATH);
  return { link: homeLink(p.b) };
}

/** Send the buyer their homes (email and/or text); with `test`, the same goes to you instead, marked as a test. */
export async function sendHomes(buyerId: string, test?: { email?: string; phone?: string }) {
  await requireHubAdmin();
  const r = await sendHomeLink(buyerId, test);
  revalidatePath(PATH);
  return r;
}

/** Start a buyer's activity over (e.g. after your own clicks on their link were counted). */
export async function resetHomeActivity(buyerId: string): Promise<{ ok: true } | { error: string }> {
  await requireHubAdmin();
  const b = await getBuyer(buyerId);
  if (!b) return { error: "This buyer has no page yet." };
  await saveBuyer(resetActivity(b));
  revalidatePath(PATH);
  return { ok: true };
}

export async function setHomeAlerts(buyerId: string, alerts: AlertFrequency): Promise<{ ok: true } | { error: string }> {
  await requireHubAdmin();
  if (!ALERT_FREQUENCIES.includes(alerts)) return { error: "Unknown alert setting." };
  const p = await portalFor(buyerId);
  if (!p) return { error: "That buyer isn't on the Buyers pipeline." };
  if (alerts !== "off" && !p.rec.email && !p.rec.phone) return { error: "Add an email or phone for this buyer first." };
  p.b.alerts = alerts;
  await saveBuyer(p.b);
  revalidatePath(PATH);
  return { ok: true };
}

/** Email and/or text for one buyer. */
export async function setHomeChannel(buyerId: string, channel: AlertChannel, on: boolean): Promise<{ ok: true } | { error: string }> {
  await requireHubAdmin();
  if (channel !== "email" && channel !== "text") return { error: "Unknown channel." };
  const p = await portalFor(buyerId);
  if (!p) return { error: "That buyer isn't on the Buyers pipeline." };
  const next = new Set(channelsOf(p.b));
  if (on) next.add(channel);
  else next.delete(channel);
  p.b.channels = (["email", "text"] as AlertChannel[]).filter((c) => next.has(c));
  await saveBuyer(p.b);
  revalidatePath(PATH);
  return { ok: true };
}

/** Which Telnyx number home texts come from. */
export async function setHomeTextFrom(number: string): Promise<{ ok: true } | { error: string }> {
  await requireHubAdmin();
  if (number) {
    const ok = (await textLines()).some((l) => l.via === "telnyx" && l.number === number && !l.disabled);
    if (!ok) return { error: "That isn't one of Highlander's Telnyx numbers." };
  }
  await saveHomeAlertSettings({ ...(await homeAlertSettings()), textFrom: number || null });
  revalidatePath(PATH);
  return { ok: true };
}

/** Edit a buyer's buy box from Home alerts: saves to their GHL contact, the same record the Buyers pipeline reads. */
export async function saveHomeBuyBox(buyerId: string, contactId: string | null, box: BuyBox, wasAreas: string[]): Promise<{ ok: true } | { error: string }> {
  await requireHubAdmin();
  const r = await saveBuyBox(buyerId, contactId, box, wasAreas, "buyers");
  if (r.error) return { error: r.error };
  revalidatePath(PATH);
  return { ok: true };
}
