import { randomBytes, randomUUID } from "node:crypto";
import { kvGet, kvSet } from "@/lib/hub/db";

// Retail buyers' home search: Steven Culebro's private listing page and alerts.
// The search itself is the buy box on the buyer's Buyers-pipeline record (GHL);
// this keeps only the portal state per buyer: link, alerts, what was sent,
// saved and passed, and what they looked at. One hub_kv row per buyer
// ("home_buyer:<buyerId>") so a buyer tapping a heart never races the alert run.

export type HomeType = "house" | "townhouse" | "condo" | "mobile";
export type AlertFrequency = "twice_weekly" | "instant" | "daily" | "off";
export const ALERT_FREQUENCIES: AlertFrequency[] = ["off", "twice_weekly", "daily", "instant"];
/** How alerts reach the buyer. Texts go with twice-a-week and hand sends (never hourly). */
export type AlertChannel = "email" | "text";

export type HomeSearch = {
  id: string;
  name: string;
  cities: string[];
  counties: string[];
  zips: string[];
  priceMin: number | null;
  priceMax: number | null;
  bedsMin: number | null;
  bathsMin: number | null;
  sqftMin: number | null;
  sqftMax: number | null;
  yearMin: number | null;
  types: HomeType[];
  pool: boolean;
} & SearchExtras;

/** Must-haves kept here (GHL has no fields for them): pool, RV gate, lot size, stories, HOA, garage, carport. */
export type SearchExtras = {
  rvGate: boolean;
  carport: boolean;
  garageMin: number | null;
  lotMin: number | null;
  /** Caps GHL has no fields for (its buy box keeps only the minimums and max sq ft). */
  lotMax: number | null;
  bedsMax: number | null;
  bathsMax: number | null;
  stories: "any" | "single" | "multi";
  hoa: "any" | "none";
  hoaMax: number | null;
  /** Mobile homes: whether the buyer wants to own the land or is fine renting the lot. */
  land: "any" | "owned" | "lot_rent";
  /** Monthly lot rent range for a mobile home on leased land. */
  lotRentMin: number | null;
  lotRentMax: number | null;
};
export const NO_EXTRAS: SearchExtras & { pool: boolean } = { pool: false, rvGate: false, carport: false, garageMin: null, lotMin: null, lotMax: null, bedsMax: null, bathsMax: null, stories: "any", hoa: "any", hoaMax: null, land: "any", lotRentMin: null, lotRentMax: null };
/** A buyer's saved must-haves, with anything missing on older rows filled in. */
export const extrasOf = (b: Pick<HomeBuyer, "extras"> | null | undefined): SearchExtras & { pool: boolean } => ({ ...NO_EXTRAS, ...(b?.extras ?? {}) });

export type BuyerEvent = { mls: string; kind: "view" | "save" | "unsave" | "pass" | "unpass" | "open" | "share"; at: string };

export type HomeBuyer = {
  /** The Buyers-pipeline record id ("g:<contactId>"). */
  id: string;
  /** The secret in the buyer's link. Anyone with it sees this buyer's page. */
  token: string;
  name: string;
  email: string;
  phone: string;
  alerts: AlertFrequency;
  /** Missing on older rows: both. */
  channels?: AlertChannel[];
  /** Where alerts go instead of the GHL contact's email / phone (set on Home alerts). */
  sendTo?: { email?: string; phone?: string };
  createdAt: string;
  /** When the last alert email went out, and when the alert run last looked. */
  lastAlertAt: string | null;
  lastCheckedAt: string | null;
  lastSeenAt: string | null;
  lastTextAt?: string | null;
  /** MLS numbers already emailed, so a listing is only sent once. */
  sent: string[];
  saved: string[];
  passed: string[];
  events: BuyerEvent[];
  /** When the buyer gave their phone and email on their page (the first heart or "Not for me"). */
  ownerOptedInAt?: string | null;
  /** When Steven last cleared this buyer's hearts on Home alerts (newer hearts show as new). */
  heartsSeenAt?: string | null;
  /** People the buyer shared the link with who gave their phone and email: tracked on their own, under this buyer. */
  members?: HomeMember[];
  /** Must-haves edited on Home alerts (missing = none). */
  extras?: Partial<SearchExtras & { pool: boolean }>;
};

type IndexRow = { id: string; token: string; name: string };

const INDEX = "home_buyers";
const keyOf = (id: string) => `home_buyer:${id}`;
const MAX_EVENTS = 300;
const MAX_SENT = 2000;

export function blankSearch(): HomeSearch {
  return { id: randomUUID().slice(0, 8), name: "", cities: [], counties: [], zips: [], priceMin: null, priceMax: null, bedsMin: null, bathsMin: null, sqftMin: null, sqftMax: null, yearMin: null, types: [], ...NO_EXTRAS };
}

/** "3 bd · 2+ ba · 1,500+ sq ft in Avondale" when the search has no name of its own. */
export function searchTitle(s: HomeSearch, lang: "en" | "es" = "en"): string {
  if (s.name.trim()) return s.name.trim();
  if (lang === "es") {
    const es = [
      s.bedsMin ? `${s.bedsMin}+ rec.` : null,
      s.bathsMin ? `${s.bathsMin}+ baños` : null,
      s.sqftMin ? `${s.sqftMin.toLocaleString("en-US")}+ pies²` : null,
      s.priceMax ? `hasta $${Math.round(s.priceMax / 1000)}K` : null,
      s.stories === "single" ? "1 planta" : s.stories === "multi" ? "2+ plantas" : null,
      s.pool ? "alberca" : null,
      s.rvGate ? "portón para RV" : null,
    ].filter(Boolean);
    const donde = [...s.cities, ...s.counties.map((c) => `condado de ${c}`), ...s.zips].join(", ");
    return [es.join(" · ") || "Casas", donde ? `en ${donde}` : ""].filter(Boolean).join(" ");
  }
  const bits = [
    s.bedsMin ? `${s.bedsMin}+ bd` : null,
    s.bathsMin ? `${s.bathsMin}+ ba` : null,
    s.sqftMin ? `${s.sqftMin.toLocaleString("en-US")}+ sq ft` : null,
    s.priceMax ? `under $${Math.round(s.priceMax / 1000)}K` : null,
    s.stories === "single" ? "1 story" : s.stories === "multi" ? "2+ story" : null,
    s.pool ? "pool" : null,
    s.rvGate ? "RV gate" : null,
  ].filter(Boolean);
  const where = [...s.cities, ...s.counties.map((c) => `${c} County`), ...s.zips].join(", ");
  return [bits.join(" · ") || "Homes", where ? `in ${where}` : ""].filter(Boolean).join(" ");
}

async function index(): Promise<IndexRow[]> {
  return (await kvGet<IndexRow[]>(INDEX)) ?? [];
}

export async function listBuyers(): Promise<HomeBuyer[]> {
  const rows = await index();
  const all = await Promise.all(rows.map((r) => kvGet<HomeBuyer>(keyOf(r.id))));
  return all.filter((b): b is HomeBuyer => !!b).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getBuyer(id: string): Promise<HomeBuyer | null> {
  return kvGet<HomeBuyer>(keyOf(id));
}

export async function buyerByToken(token: string): Promise<HomeBuyer | null> {
  if (!/^[A-Za-z0-9_-]{12,64}$/.test(token)) return null;
  const row = (await index()).find((r) => r.token === token);
  return row ? getBuyer(row.id) : null;
}

export async function saveBuyer(b: HomeBuyer): Promise<void> {
  b.events = b.events.slice(-MAX_EVENTS);
  for (const m of b.members ?? []) m.events = m.events.slice(-MAX_EVENTS);
  b.sent = b.sent.slice(-MAX_SENT);
  await kvSet(keyOf(b.id), b);
  const rows = await index();
  const row = { id: b.id, token: b.token, name: b.name };
  const at = rows.findIndex((r) => r.id === b.id);
  if (at === -1) rows.push(row);
  else rows[at] = row;
  await kvSet(INDEX, rows);
}

/** The buyer's portal, made the first time it's asked for (alerts start off until turned on). */
export async function ensureBuyer(input: Pick<HomeBuyer, "id" | "name" | "email" | "phone">): Promise<HomeBuyer> {
  const have = await getBuyer(input.id);
  if (have) {
    if (have.name !== input.name || have.email !== input.email || have.phone !== input.phone) {
      Object.assign(have, input);
      await saveBuyer(have);
    }
    return have;
  }
  const b: HomeBuyer = {
    ...input,
    token: randomBytes(12).toString("base64url"),
    alerts: "off",
    createdAt: new Date().toISOString(),
    lastAlertAt: null,
    lastCheckedAt: null,
    lastSeenAt: null,
    sent: [],
    saved: [],
    passed: [],
    events: [],
  };
  await saveBuyer(b);
  return b;
}

export async function deleteBuyer(id: string): Promise<void> {
  await kvSet(keyOf(id), null);
  await kvSet(INDEX, (await index()).filter((r) => r.id !== id));
}

/** The email and phone alerts go to: the one set on Home alerts, else the buyer's record. */
export const sendToOf = (b: Pick<HomeBuyer, "sendTo"> | null | undefined, rec: { email?: string | null; phone?: string | null }) => ({
  email: (b?.sendTo?.email || rec.email || "").trim(),
  phone: (b?.sendTo?.phone || rec.phone || "").trim(),
});

export const channelsOf = (b: Pick<HomeBuyer, "channels">): AlertChannel[] => b.channels ?? ["email", "text"];

// ── Home alert settings (one row) ───────────────────────────────────────────

export type HomeAlertSettings = { textFrom: string | null };
const SETTINGS = "home_alert_settings";
export async function homeAlertSettings(): Promise<HomeAlertSettings> {
  return { textFrom: null, ...((await kvGet<HomeAlertSettings>(SETTINGS)) ?? {}) };
}
export async function saveHomeAlertSettings(s: HomeAlertSettings): Promise<void> {
  await kvSet(SETTINGS, s);
}

/** Clears what the buyer did on their page (visits, views, saved, passed). Link, alerts and sent homes stay. */
/** Someone the buyer shared their link with, who opted in: their own hearts, passes and views. */
export type HomeMember = {
  id: string;
  name: string;
  phone: string;
  email: string;
  /** Their GHL contact (made when they opted in), when GHL is set up. */
  contactId: string | null;
  createdAt: string;
  saved: string[];
  passed: string[];
  events: BuyerEvent[];
  lastSeenAt: string | null;
};

type Tracked = Pick<HomeBuyer, "saved" | "passed" | "events" | "lastSeenAt">;

const digits10 = (p: string | null | undefined) => (p ?? "").replace(/\D/g, "").slice(-10);
const sameEmail = (a: string | null | undefined, b: string | null | undefined) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
const samePhone = (a: string | null | undefined, b: string | null | undefined) => digits10(a).length === 10 && digits10(a) === digits10(b);

/**
 * Who opted in on a buyer's link: the buyer themselves (their phone or email matches the record or the one set
 * on Home alerts), someone already added under them, or nobody yet (a new person).
 */
export function whoIs(b: HomeBuyer, input: { phone: string; email: string }): "owner" | HomeMember | null {
  const own = [b.phone, b.sendTo?.phone].some((p) => samePhone(p, input.phone)) || [b.email, b.sendTo?.email].some((e) => sameEmail(e, input.email));
  if (own) return "owner";
  return (b.members ?? []).find((m) => samePhone(m.phone, input.phone) || sameEmail(m.email, input.email)) ?? null;
}

export function newMember(input: { name: string; phone: string; email: string; contactId: string | null }): HomeMember {
  return { id: randomBytes(6).toString("base64url"), ...input, createdAt: new Date().toISOString(), saved: [], passed: [], events: [], lastSeenAt: null };
}

export function resetActivity(b: HomeBuyer): HomeBuyer {
  b.events = [];
  b.saved = [];
  b.passed = [];
  b.lastSeenAt = null;
  for (const m of b.members ?? []) Object.assign(m, { events: [], saved: [], passed: [], lastSeenAt: null });
  return b;
}

/** Saves, passes and views from the buyer's page. Returns the updated buyer. */
export function applyEvent<T extends Tracked>(b: T, mls: string, kind: BuyerEvent["kind"], at = new Date().toISOString()): T {
  const without = (list: string[]) => list.filter((m) => m !== mls);
  if (kind === "save") { b.saved = [...without(b.saved), mls]; b.passed = without(b.passed); }
  if (kind === "unsave") b.saved = without(b.saved);
  if (kind === "pass") { b.passed = [...without(b.passed), mls]; b.saved = without(b.saved); }
  if (kind === "unpass") b.passed = without(b.passed);
  // A buyer reopening the same home within the hour is one view.
  const last = b.events[b.events.length - 1];
  const repeat = kind === "view" && last?.kind === "view" && last.mls === mls && Date.parse(at) - Date.parse(last.at) < 3_600_000;
  if (!repeat) b.events.push({ mls, kind, at });
  b.lastSeenAt = at;
  return b;
}
