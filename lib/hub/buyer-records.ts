/**
 * One buyer record for both Buyers views: the GHL contact is the source of truth, and the linked
 * REsimpli buyer fills in only what GHL doesn't have (deal history, answers GHL never stored).
 * Pure: the server code in ghl-buyers.ts loads the rows and calls this.
 */
import type { DirectoryBuyer } from "./buyer-directory";

/** The buy box as GHL contact custom fields (names as they appear in GHL). */
export const FIELD = {
  areas: "Buying areas",
  propertyTypes: "Property types",
  priceRange: "Price range",
  strategy: "Exit strategy",
  funding: "Funding",
  proofOfFunds: "Proof of funds",
  closeTime: "Close time",
  minBeds: "Min beds",
  minBaths: "Min baths",
  minSqft: "Min sqft",
  maxSqft: "Max sqft",
  minYear: "Min year built",
  dealsLastYear: "Deals last year",
  dealsWithUs: "Deals with us",
  titleCompany: "Title company",
} as const;
export const BUY_BOX_FIELDS = Object.values(FIELD);

export type MirrorOpp = {
  id: string;
  name: string | null;
  stageId: string;
  status: string;
  contactName: string | null;
  company: string | null;
  phone: string | null;
  email: string | null;
  tags: string[];
  createdAt: number;
};
export type MirrorContact = {
  id: string;
  name?: string | null;
  contactName?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  companyName?: string | null;
  email?: string | null;
  phone?: string | null;
  tags?: string[] | null;
  dateAdded?: string | null;
  customFields?: { id: string; value?: unknown }[] | null;
};
export type MirrorRow = { contactId: string; opp: MirrorOpp | null; contact: MirrorContact | null; rsBuyerId: string | null };

export const phoneKey = (v?: string | null) => (v ?? "").replace(/\D/g, "").slice(-10);
const clean = (v?: string | null) => (v ?? "").trim() || null;

const STATE_NAMES: Record<string, string> = {
  arizona: "AZ", california: "CA", texas: "TX", nevada: "NV", "new mexico": "NM", colorado: "CO", utah: "UT", florida: "FL",
};
const title = (s: string) => s.trim().toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * "Mesa, Pinal County, AZ" → cities / counties / states, the way the directory keeps them. `counties`:
 * county names known without the word "County" (the REsimpli import writes "Pinal", not "Pinal County").
 */
export function splitAreas(v: string | string[], counties: Set<string> = new Set()): { cities: string[]; counties: string[]; states: string[] } {
  const parts = (Array.isArray(v) ? v : v.split(/[,;\n]/)).map((x) => x.trim()).filter(Boolean);
  const out = { cities: [] as string[], counties: [] as string[], states: [] as string[] };
  for (const p of parts) {
    const low = p.toLowerCase();
    if (p.length === 2) out.states.push(p.toUpperCase());
    else if (STATE_NAMES[low]) out.states.push(STATE_NAMES[low]);
    else if (/\s+county$/i.test(p)) out.counties.push(title(p.replace(/\s+county$/i, "")));
    else if (counties.has(low)) out.counties.push(title(p));
    else out.cities.push(title(p));
  }
  return { cities: [...new Set(out.cities)], counties: [...new Set(out.counties)], states: [...new Set(out.states)] };
}

/** A custom field's text on a contact ("" when unset). */
export function fieldText(c: MirrorContact | null, id: string | undefined): string {
  if (!c || !id) return "";
  const v = c.customFields?.find((f) => f.id === id)?.value;
  if (Array.isArray(v)) return v.map(String).join(", ");
  return v == null || typeof v === "object" ? "" : String(v).trim();
}

/** The first number in a field ("1,500-2,000" → 1500). */
const toNum = (s: string) => {
  const m = s.match(/\d[\d,]*(\.\d+)?/);
  return m ? Number(m[0].replace(/,/g, "")) : null;
};
const list = (s: string) => s.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);

/** The REsimpli buyer a GHL contact belongs to: its saved link, else the same phone (last 10) or email. */
export function matchDirectory(row: MirrorRow, directory: DirectoryBuyer[]): DirectoryBuyer | null {
  if (row.rsBuyerId) return directory.find((d) => d.id === row.rsBuyerId) ?? null;
  const phone = phoneKey(row.contact?.phone ?? row.opp?.phone);
  const email = (row.contact?.email ?? row.opp?.email ?? "").trim().toLowerCase();
  return directory.find((d) => (phone && phoneKey(d.phone) === phone) || (email && (d.email ?? "").toLowerCase() === email)) ?? null;
}

/**
 * The record both views show. GHL wins for everything it holds (name, phone, email, company, tags,
 * buy box fields, VIP = the VIP Buyers stage); the REsimpli buyer only fills the gaps.
 */
export function mergeBuyer(
  row: MirrorRow,
  d: DirectoryBuyer | null,
  fieldIds: Map<string, string>,
  vipStage: string | null,
  counties: Set<string> = new Set(),
): DirectoryBuyer {
  const c = row.contact;
  const o = row.opp;
  const f = (name: string) => fieldText(c, fieldIds.get(name));
  const areasText = f(FIELD.areas);
  const areas = areasText ? splitAreas(areasText, counties) : null;
  // First/last name as typed (GHL's contactName is a lowercase search key).
  const ghlName = clean([c?.firstName, c?.lastName].filter(Boolean).join(" ")) || clean(c?.name) || clean(o?.contactName) || clean(c?.contactName);
  const ghlTags = (c?.tags ?? o?.tags ?? []).map((t) => t.toLowerCase());
  const pick = (name: string, fallback: string | null | undefined) => f(name) || fallback || null;
  const pickNum = (name: string, fallback: number | null | undefined) => toNum(f(name)) ?? fallback ?? null;
  return {
    id: d?.id ?? `g:${row.contactId}`,
    contactId: row.contactId,
    name: ghlName || d?.name || clean(c?.companyName) || "Unknown",
    company: clean(c?.companyName) || clean(o?.company) || d?.company || null,
    rsCompany: d?.rsCompany ?? null,
    contact: d?.contact ?? null,
    vip: o && vipStage ? o.status === "open" && o.stageId === vipStage : (d?.vip ?? false),
    phone: clean(c?.phone) || clean(o?.phone) || d?.phone || null,
    email: clean(c?.email) || clean(o?.email) || d?.email || null,
    states: areas ? areas.states : (d?.states ?? []),
    counties: areas ? areas.counties : (d?.counties ?? []),
    cities: areas ? areas.cities : (d?.cities ?? []),
    tags: [...new Set([...ghlTags, ...(d?.tags ?? [])])],
    funding: pick(FIELD.funding, d?.funding),
    closeTime: pick(FIELD.closeTime, d?.closeTime),
    titleCompany: pick(FIELD.titleCompany, d?.titleCompany),
    minBeds: pickNum(FIELD.minBeds, d?.minBeds),
    minBaths: pickNum(FIELD.minBaths, d?.minBaths),
    minSqft: pickNum(FIELD.minSqft, d?.minSqft),
    maxSqft: pickNum(FIELD.maxSqft, d?.maxSqft),
    minYear: pickNum(FIELD.minYear, d?.minYear),
    notes: d?.notes ?? "",
    rsDeals: d?.rsDeals ?? 0,
    deals: d?.deals ?? [],
    dealsLastYear: pick(FIELD.dealsLastYear, d?.dealsLastYear),
    proofOfFunds: pick(FIELD.proofOfFunds, d?.proofOfFunds),
    strategies: f(FIELD.strategy) ? list(f(FIELD.strategy)) : (d?.strategies ?? []),
    propertyTypes: f(FIELD.propertyTypes) ? list(f(FIELD.propertyTypes)) : (d?.propertyTypes ?? []),
    priceRanges: f(FIELD.priceRange) ? list(f(FIELD.priceRange)) : (d?.priceRanges ?? []),
    createdAt: d?.createdAt ?? (o?.createdAt || (c?.dateAdded ? new Date(c.dateAdded).getTime() || 0 : 0)),
    stage: d?.stage ?? "ghl",
  };
}

/**
 * Everyone, once: every mirrored GHL buyer merged with its REsimpli match, then the REsimpli buyers
 * that have no GHL contact yet (contactId null). Also says which rows got a new REsimpli link.
 */
export function buildRecords(
  rows: MirrorRow[],
  directory: DirectoryBuyer[],
  fieldIds: Map<string, string>,
  vipStage: string | null,
  counties: Set<string> = new Set(),
): { buyers: DirectoryBuyer[]; newLinks: { contactId: string; rsBuyerId: string }[] } {
  const taken = new Set(rows.map((r) => r.rsBuyerId).filter(Boolean) as string[]);
  const newLinks: { contactId: string; rsBuyerId: string }[] = [];
  const buyers: DirectoryBuyer[] = [];
  for (const r of rows) {
    let d = matchDirectory(r, directory);
    if (d && !r.rsBuyerId) {
      // One REsimpli buyer links to one contact: the first match keeps it.
      if (taken.has(d.id)) d = null;
      else {
        taken.add(d.id);
        newLinks.push({ contactId: r.contactId, rsBuyerId: d.id });
      }
    }
    buyers.push(mergeBuyer(r, d, fieldIds, vipStage, counties));
  }
  for (const d of directory) if (!taken.has(d.id)) buyers.push({ ...d, contactId: null });
  return { buyers, newLinks };
}
