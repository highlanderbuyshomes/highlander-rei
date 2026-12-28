import { kvGet, kvSet } from "@/lib/hub/db";
import type { FbDeal, FbGroup, FbInquiry, PermissionRecord } from "./model";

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

export type FbSettings = { autoQueueOnYes: boolean; groups: FbGroup[] };
const SETTINGS_KEY = "fb_settings";

/** Off for now: an agent's yes waits for you to press Send to Grok. On: it goes to Grok by itself. */
export async function loadFbSettings(): Promise<FbSettings> {
  return { autoQueueOnYes: false, groups: [], ...((await kvGet<Partial<FbSettings>>(SETTINGS_KEY)) ?? {}) };
}

export async function saveFbSettings(s: FbSettings) {
  await kvSet(SETTINGS_KEY, s);
}

const digits = (p: string) => p.replace(/\D/g, "").slice(-10);

/** The newest deal still waiting on this agent's answer, by the phone they texted back from. */
export async function dealAwaitingAgent(phone: string) {
  const key = digits(phone);
  if (key.length < 10) return null;
  return (await loadDeals()).find((d) => d.permission && digits(d.permission.agentPhone) === key && (d.status === "asking" || (d.status === "agent_ok" && d.permission.answeredBy === "text"))) ?? null;
}

const RECORDS_KEY = "fb_permission_records";

/** The permission record: every ask and answer, append-only. Removing a deal never touches it. */
export async function loadPermissionRecords(): Promise<PermissionRecord[]> {
  return (await kvGet<PermissionRecord[]>(RECORDS_KEY)) ?? [];
}

export async function addPermissionRecord(r: PermissionRecord) {
  await kvSet(RECORDS_KEY, [r, ...(await loadPermissionRecords())]);
}
