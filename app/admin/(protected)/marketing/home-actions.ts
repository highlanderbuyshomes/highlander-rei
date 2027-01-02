"use server";

import { revalidatePath } from "next/cache";
import { ghlConfig, ghlContactUrl, type GhlUser } from "@/lib/hub/ghl";
import { loadPipeline, type Opp } from "@/lib/hub/ghl-pipeline";
import { ghlTeam } from "../pipeline/_ui/bulk-actions";
import { requireHubAdmin } from "@/lib/hub/auth";
import { textLines } from "@/lib/hub/text-lines";
import { buyerRecord, homeLink } from "@/lib/homes/portal";
import { sendHomeLink } from "@/lib/homes/send";
import { smsNumber } from "@/lib/homes/texts";
import { saveBuyBox } from "../pipeline/_ui/dialer-actions";
import type { BuyBox } from "../pipeline/_ui/dialer-shared";
import { ALERT_FREQUENCIES, NO_EXTRAS, channelsOf, sendToOf, ensureBuyer, getBuyer, homeAlertSettings, resetActivity, saveBuyer, saveHomeAlertSettings, type AlertChannel, type AlertFrequency } from "@/lib/homes/store";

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

/** Mark a buyer's hearts as seen (the heart badge on Home alerts counts only newer ones). Their hearts stay. */
export async function clearHomeHearts(buyerId: string): Promise<{ ok: true } | { error: string }> {
  await requireHubAdmin();
  const b = await getBuyer(buyerId);
  if (!b) return { error: "This buyer has no page yet." };
  b.heartsSeenAt = new Date().toISOString();
  await saveBuyer(b);
  revalidatePath(PATH);
  return { ok: true };
}

export async function setHomeAlerts(buyerId: string, alerts: AlertFrequency): Promise<{ ok: true } | { error: string }> {
  await requireHubAdmin();
  if (!ALERT_FREQUENCIES.includes(alerts)) return { error: "Unknown alert setting." };
  const p = await portalFor(buyerId);
  if (!p) return { error: "That buyer isn't on the Buyers pipeline." };
  const to = sendToOf(p.b, p.rec);
  if (alerts !== "off" && !to.email && !to.phone) return { error: "Add an email or phone for this buyer first." };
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

type Extras = typeof NO_EXTRAS;
/** Baths can be halves (2.5). */
const half = (n: unknown) => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.round(n * 2) / 2 : null);
const count = (n: unknown) => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.round(n) : null);

/**
 * Edit a buyer's buy box from Home alerts. The GHL fields (area, price, beds…) go to their contact, the same
 * record the Buyers pipeline reads (only when `box` changed); the must-haves GHL has no fields for go on their page.
 */
export async function saveHomeBuyBox(buyerId: string, contactId: string | null, box: BuyBox | null, wasAreas: string[], extras: Extras): Promise<{ ok: true } | { error: string }> {
  await requireHubAdmin();
  const p = await portalFor(buyerId);
  if (!p) return { error: "That buyer isn't on the Buyers pipeline." };
  p.b.extras = {
    pool: !!extras.pool,
    rvGate: !!extras.rvGate,
    carport: !!extras.carport,
    garageMin: count(extras.garageMin),
    lotMin: count(extras.lotMin),
    lotMax: count(extras.lotMax),
    bedsMax: count(extras.bedsMax),
    bathsMax: half(extras.bathsMax),
    stories: extras.stories === "single" || extras.stories === "multi" ? extras.stories : "any",
    hoa: extras.hoa === "none" ? "none" : "any",
    hoaMax: count(extras.hoaMax),
    land: extras.land === "owned" || extras.land === "lot_rent" ? extras.land : "any",
    lotRentMin: count(extras.lotRentMin),
    lotRentMax: count(extras.lotRentMax),
  };
  await saveBuyer(p.b);
  if (box) {
    const r = await saveBuyBox(buyerId, contactId, box, wasAreas, "buyers");
    if (r.error) return { error: r.error };
  }
  revalidatePath(PATH);
  return { ok: true };
}

/** The email or phone alerts go to for this buyer (empty = back to the one on their GHL contact). Their GHL contact isn't changed. */
export async function setHomeContact(buyerId: string, field: "email" | "phone", value: string): Promise<{ ok: true; value: string } | { error: string }> {
  await requireHubAdmin();
  if (field !== "email" && field !== "phone") return { error: "Unknown field." };
  const v = value.trim();
  if (v && field === "email" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return { error: "That email doesn't look right." };
  if (v && field === "phone" && !smsNumber(v)) return { error: "Enter a 10-digit US phone number." };
  const p = await portalFor(buyerId);
  if (!p) return { error: "That buyer isn't on the Buyers pipeline." };
  const original = (field === "email" ? p.rec.email : p.rec.phone)?.trim() ?? "";
  const next = { ...(p.b.sendTo ?? {}) };
  if (!v || v === original) delete next[field];
  else next[field] = v;
  p.b.sendTo = next.email || next.phone ? next : undefined;
  await saveBuyer(p.b);
  revalidatePath(PATH);
  return { ok: true, value: sendToOf(p.b, p.rec)[field] };
}

/** What opens when a buyer's name is clicked: their Buyers pipeline card, same as on the Pipeline. */
export type BuyerCardData = { opp: Opp; stages: { id: string; name: string }[]; team: GhlUser[]; contactBase: string | null };

export async function buyerCard(contactId: string): Promise<BuyerCardData | { error: string }> {
  await requireHubAdmin();
  if (!ghlConfig()) return { error: "Connect GHL in Settings to open their card." };
  const [res, team] = await Promise.all([loadPipeline("buyers"), ghlTeam()]);
  if (!res.pipeline) return { error: res.error ?? "Couldn't load the Buyers pipeline." };
  const opp = res.pipeline.opps.find((o) => o.contactId === contactId);
  if (!opp) return { error: "They don't have a card on the Buyers pipeline." };
  return { opp, stages: res.pipeline.stages, team, contactBase: ghlContactUrl("") };
}
