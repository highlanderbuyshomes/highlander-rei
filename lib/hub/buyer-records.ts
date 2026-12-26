/**
 * One record per contact for the Pipeline views, read from the board's GHL copy (copied from the THC admin's
 * src/lib/buyer-records.ts). Pure: the server code in ghl-buyers.ts loads the rows and calls this.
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
  address1?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  source?: string | null;
};
export type MirrorRow = { contactId: string; opp: MirrorOpp | null; contact: MirrorContact | null };

export const phoneKey = (v?: string | null) => (v ?? "").replace(/\D/g, "").slice(-10);
const clean = (v?: string | null) => (v ?? "").trim() || null;

const STATE_NAMES: Record<string, string> = {
  arizona: "AZ", california: "CA", texas: "TX", nevada: "NV", "new mexico": "NM", colorado: "CO", utah: "UT", florida: "FL",
};
const title = (s: string) => s.trim().toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * "Mesa, Pinal County, AZ" → cities / counties / states. `counties`: county names known without the
 * word "County" (someone may type "Pinal", not "Pinal County").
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

/**
 * The record the views show, all from GHL: name, phone, email, company, tags, the buy box custom fields,
 * and VIP = an open card in the VIP stage. Notes and closed deals are filled in later from the admin's tables.
 */
export function mergeBuyer(row: MirrorRow, fieldIds: Map<string, string>, vipStage: string | null, counties: Set<string> = new Set()): DirectoryBuyer {
  const c = row.contact;
  const o = row.opp;
  const f = (name: string) => fieldText(c, fieldIds.get(name));
  const areas = splitAreas(f(FIELD.areas), counties);
  // First/last name as typed (GHL's contactName is a lowercase search key).
  const ghlName = clean([c?.firstName, c?.lastName].filter(Boolean).join(" ")) || clean(c?.name) || clean(o?.contactName) || clean(c?.contactName);
  const text = (name: string) => f(name) || null;
  const num = (name: string) => toNum(f(name));
  const items = (name: string) => (f(name) ? list(f(name)) : []);
  return {
    id: `g:${row.contactId}`,
    contactId: row.contactId,
    name: ghlName || clean(c?.companyName) || "Unknown",
    company: clean(c?.companyName) || clean(o?.company) || null,
    contact: null,
    vip: !!o && !!vipStage && o.status === "open" && o.stageId === vipStage,
    phone: clean(c?.phone) || clean(o?.phone) || null,
    email: clean(c?.email) || clean(o?.email) || null,
    states: areas.states,
    counties: areas.counties,
    cities: areas.cities,
    tags: [...new Set((c?.tags ?? o?.tags ?? []).map((t) => t.toLowerCase()))],
    funding: text(FIELD.funding),
    closeTime: text(FIELD.closeTime),
    titleCompany: text(FIELD.titleCompany),
    minBeds: num(FIELD.minBeds),
    minBaths: num(FIELD.minBaths),
    minSqft: num(FIELD.minSqft),
    maxSqft: num(FIELD.maxSqft),
    minYear: num(FIELD.minYear),
    notes: "",
    deals: [],
    dealsLastYear: text(FIELD.dealsLastYear),
    proofOfFunds: text(FIELD.proofOfFunds),
    strategies: items(FIELD.strategy),
    propertyTypes: items(FIELD.propertyTypes),
    priceRanges: items(FIELD.priceRange),
    createdAt: o?.createdAt || (c?.dateAdded ? new Date(c.dateAdded).getTime() || 0 : 0),
    stageId: o?.stageId ?? null,
    oppName: clean(o?.name),
    address: addressOf(c),
    source: clean(c?.source),
  };
}

/** "123 Main St, Mesa, AZ 85201" from the GHL contact, or null. */
function addressOf(c: MirrorContact | null): string | null {
  if (!c) return null;
  const tail = [clean(c.city), [clean(c.state), clean(c.postalCode)].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  return [clean(c.address1), tail].filter(Boolean).join(", ") || null;
}

/** One record per mirrored contact, in mirror order. */
export function buildRecords(rows: MirrorRow[], fieldIds: Map<string, string>, vipStage: string | null, counties: Set<string> = new Set()): DirectoryBuyer[] {
  return rows.map((r) => mergeBuyer(r, fieldIds, vipStage, counties));
}
