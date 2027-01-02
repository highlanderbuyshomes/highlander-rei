import type { DirectoryBuyer } from "@/lib/hub/buyer-directory";
import { parsePriceRange } from "@/app/admin/(protected)/pipeline/_ui/dialer-shared";
import { NO_EXTRAS, type HomeSearch, type HomeType } from "./store";

// A buyer's buy box (Buyers pipeline, GHL fields) as a home search, and the
// rules for whether a listing fits it. Pure: no database here.

const TYPE_RULES: { type: HomeType; match: RegExp }[] = [
  // ARMLS: "Mfg/Mobile Housing", "Modular/Pre-Fab".
  { type: "mobile", match: /mobile|manufactured|mfg|modular|pre-?fab/i },
  { type: "condo", match: /condo|apartment|loft/i },
  { type: "townhouse", match: /town\s*h|patio|gemini|twin/i },
  { type: "house", match: /single|sfr|house|detached|residen/i },
];

/** "Single Family, Townhome" → ["house", "townhouse"]. Unknown words (land, multifamily) are dropped. */
export function homeTypes(values: string[]): HomeType[] {
  const out = new Set<HomeType>();
  for (const v of values) for (const r of TYPE_RULES) if (r.match.test(v)) { out.add(r.type); break; }
  return [...out];
}

export function searchFromBuyBox(b: Pick<DirectoryBuyer, "id" | "cities" | "counties" | "priceRanges" | "minBeds" | "minBaths" | "minSqft" | "maxSqft" | "minYear" | "propertyTypes">): HomeSearch {
  const { priceMin, priceMax } = parsePriceRange(b.priceRanges);
  // Each area as typed ("Goodyear", "Goodyear AZ", "85395", "85395-1234", "Tolleson 85353"): ZIPs and city names.
  const zips = new Set<string>();
  const cities = new Set<string>();
  for (const raw of b.cities) {
    const zip = raw.match(/\b(\d{5})(?:-\d{4})?\b/);
    if (zip) zips.add(zip[1]);
    const name = raw.replace(/\b\d{5}(?:-\d{4})?\b/g, "").replace(/[\s,]+(az|ariz|arizona)\.?\s*$/i, "").trim();
    if (name && /[a-z]/i.test(name)) cities.add(name);
  }
  return {
    id: b.id,
    name: "",
    cities: [...cities],
    counties: b.counties.map((c) => c.replace(/\s+county$/i, "").trim()).filter(Boolean),
    zips: [...zips],
    priceMin: priceMin || null,
    priceMax: priceMax || null,
    bedsMin: b.minBeds,
    bathsMin: b.minBaths,
    sqftMin: b.minSqft,
    sqftMax: b.maxSqft,
    yearMin: b.minYear,
    types: homeTypes(b.propertyTypes),
    ...NO_EXTRAS,
  };
}

/** A search with no area would mean "every home in Arizona": treat it as not set up yet. */
export const searchReady = (s: HomeSearch) => s.cities.length + s.counties.length + s.zips.length > 0;

export type ListingFacts = {
  mls: string;
  status: string;
  price: number | null;
  listDate: string | null;
  address: string;
  city: string;
  zip: string;
  county: string | null;
  beds: number | null;
  baths: number | null;
  sqft: number | null;
  lotSqft: number | null;
  yearBuilt: number | null;
  subType: string;
  pool: boolean;
  dom: number | null;
  /** A Coming Soon home's first day on the market (ISO date), when the MLS has set one. */
  comingOn: string | null;
  garage: number | null;
  stories: number | null;
  /** HOA dues per month. */
  hoaMonthly: number | null;
  /** On leased land (park homes: the buyer pays lot rent). */
  landLease: boolean;
  /** Lot rent per month, when the land is leased. */
  lotRent: number | null;
  /** In an HOA (dues or the feed's yes/no). */
  hoa: boolean;
  carport: number | null;
  rvGate: boolean;
  remarks: string;
  office: string;
  latitude: number | null;
  longitude: number | null;
};

const same = (a: string | null | undefined, b: string) => (a ?? "").trim().toLowerCase() === b.trim().toLowerCase();

/** Why a listing does or doesn't fit (null = it fits). */
export function misfit(l: ListingFacts, s: HomeSearch): string | null {
  const inArea = s.cities.some((c) => same(l.city, c)) || s.counties.some((c) => same(l.county, c)) || s.zips.some((z) => l.zip.startsWith(z));
  if (!inArea) return "area";
  if (s.priceMin != null && (l.price ?? 0) < s.priceMin) return "price";
  if (s.priceMax != null && (l.price ?? Infinity) > s.priceMax) return "price";
  if (s.bedsMin != null && (l.beds ?? 0) < s.bedsMin) return "beds";
  if (s.bedsMax != null && l.beds != null && l.beds > s.bedsMax) return "beds";
  if (s.bathsMin != null && (l.baths ?? 0) < s.bathsMin) return "baths";
  if (s.bathsMax != null && l.baths != null && l.baths > s.bathsMax) return "baths";
  if (s.sqftMin != null && (l.sqft ?? 0) < s.sqftMin) return "sqft";
  if (s.sqftMax != null && (l.sqft ?? Infinity) > s.sqftMax) return "sqft";
  if (s.yearMin != null && (l.yearBuilt ?? 0) < s.yearMin) return "year";
  if (s.types.length) {
    const t = homeTypes([l.subType]);
    if (t.length && !t.some((x) => s.types.includes(x))) return "type";
  }
  // A home on leased land (lot rent) only fits a buyer who asked for mobile homes and is fine renting the lot.
  if (l.landLease) {
    if (!s.types.includes("mobile") || s.land === "owned") return "land";
    if (s.lotRentMin != null && (l.lotRent ?? 0) < s.lotRentMin) return "lot rent";
    if (s.lotRentMax != null && l.lotRent != null && l.lotRent > s.lotRentMax) return "lot rent";
  } else if (s.land === "lot_rent" && homeTypes([l.subType]).includes("mobile")) return "land";
  if (s.pool && !l.pool) return "pool";
  if (s.rvGate && !l.rvGate) return "rv";
  if (s.carport && !(l.carport && l.carport > 0)) return "carport";
  if (s.garageMin != null && (l.garage ?? 0) < s.garageMin) return "garage";
  if (s.lotMin != null && (l.lotSqft ?? 0) < s.lotMin) return "lot";
  if (s.lotMax != null && l.lotSqft != null && l.lotSqft > s.lotMax) return "lot";
  // Unknown stories pass: most ARMLS rows say, and dropping the rest would hide real fits.
  if (s.stories === "single" && l.stories != null && l.stories > 1) return "stories";
  if (s.stories === "multi" && l.stories != null && l.stories < 2) return "stories";
  if (s.hoa === "none" && l.hoa) return "hoa";
  if (s.hoaMax != null && (l.hoaMonthly ?? 0) > s.hoaMax) return "hoa";
  return null;
}

