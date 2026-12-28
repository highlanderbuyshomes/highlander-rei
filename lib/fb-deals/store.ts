import { kvGet, kvSet } from "@/lib/hub/db";
import type { FbDeal, FbInquiry } from "./model";

// Kept in hub_kv as two JSON lists: posts are a handful a week, so a table isn't worth a migration yet.
const DEALS_KEY = "fb_deals";
const INQUIRIES_KEY = "fb_inquiries";

export async function loadDeals(): Promise<FbDeal[]> {
  return (await kvGet<FbDeal[]>(DEALS_KEY)) ?? [];
}

export async function loadInquiries(): Promise<FbInquiry[]> {
  return (await kvGet<FbInquiry[]>(INQUIRIES_KEY)) ?? [];
}

export async function findDeal(id: string) {
  return (await loadDeals()).find((d) => d.id === id) ?? null;
}

export async function dealForListing(listingId: string) {
  return (await loadDeals()).find((d) => d.listingId === listingId) ?? null;
}

/** Insert or replace by id; newest first. */
export async function saveDeal(deal: FbDeal) {
  const all = await loadDeals();
  await kvSet(DEALS_KEY, [deal, ...all.filter((d) => d.id !== deal.id)]);
  return deal;
}

export async function updateDeal(id: string, patch: Partial<FbDeal>) {
  const all = await loadDeals();
  const cur = all.find((d) => d.id === id);
  if (!cur) return null;
  const next = { ...cur, ...patch, updatedAt: new Date().toISOString() };
  await kvSet(DEALS_KEY, all.map((d) => (d.id === id ? next : d)));
  return next;
}

export async function removeDeal(id: string) {
  await kvSet(DEALS_KEY, (await loadDeals()).filter((d) => d.id !== id));
  await kvSet(INQUIRIES_KEY, (await loadInquiries()).filter((i) => i.dealId !== id));
}

export async function addInquiry(inq: FbInquiry) {
  await kvSet(INQUIRIES_KEY, [inq, ...(await loadInquiries())].slice(0, 2000));
  return inq;
}

export async function updateInquiry(id: string, patch: Partial<FbInquiry>) {
  const all = await loadInquiries();
  const cur = all.find((i) => i.id === id);
  if (!cur) return null;
  const next = { ...cur, ...patch };
  await kvSet(INQUIRIES_KEY, all.map((i) => (i.id === id ? next : i)));
  return next;
}
