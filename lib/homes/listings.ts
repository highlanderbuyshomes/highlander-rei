import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { kvGetMany, kvSetMany } from "@/lib/hub/db";
import { DEFAULT_API_URL, isResoConfigured } from "@/lib/integrations/reso";
import { misfit, type ListingFacts } from "./search";
import type { HomeSearch } from "./store";

// Listings for a home search, from the hourly ARMLS sync (MlsListing + Property),
// plus photos fetched from the feed on demand and cached.

/** What a buyer can still get: on the market or coming soon. */
export const FOR_SALE = ["Active", "Coming Soon"];

const insensitive = (v: string) => ({ equals: v, mode: "insensitive" as const });

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown): string => (typeof v === "string" ? v : "");

type Row = Prisma.MlsListingGetPayload<{ include: { property: true } }>;

const PER_YEAR: Record<string, number> = { monthly: 12, quarterly: 4, "semi-annually": 2, annually: 1, "bi-monthly": 6 };
/** HOA dues as a monthly amount ("Quarterly" $300 → $100). ARMLS sends the fee monthly unless it says otherwise. */
export function monthly(fee: number | null, frequency: string): number | null {
  if (!fee || fee <= 0) return null;
  const n = PER_YEAR[frequency.trim().toLowerCase()];
  return Math.round(n ? (fee * n) / 12 : fee);
}

const SMALL = new Set(["N", "S", "E", "W", "NE", "NW", "SE", "SW"]);
/** "12031 W BELMONT Drive, Avondale, AZ 85323" → "12031 W Belmont Drive" (city and zip are shown on their own). */
export function streetOnly(s: string): string {
  return s
    .split(",")[0]
    .trim()
    .split(/\s+/)
    .map((w) => (SMALL.has(w.toUpperCase()) ? w.toUpperCase() : /\d/.test(w) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join(" ");
}

/** ARMLS cuts public remarks at 800 characters, often mid-word: end at the last full sentence instead. */
export function wholeSentences(text: string): string {
  const t = text.trim();
  if (!t || /[.!?)"']$/.test(t)) return t;
  const end = Math.max(-1, ...[...t.matchAll(/[.!?](?=\s)/g)].map((m) => m.index));
  return end > t.length / 2 ? t.slice(0, end + 1).trim() : t;
}

export function factsOf(r: Row): ListingFacts {
  const raw = (r.rawJson ?? {}) as Record<string, unknown>;
  const praw = (r.property.rawJson ?? {}) as Record<string, unknown>;
  const parking = [raw.ParkingFeatures, raw.ExteriorFeatures, raw.Fencing].flat().filter((v) => typeof v === "string").join(", ");
  const hoaMonthly = monthly(num(raw.AssociationFee), str(raw.AssociationFeeFrequency));
  const landLease = raw.LandLeaseYN === true || praw.LandLeaseYN === true || /land lease|leasehold/i.test(str(raw.Ownership) || str(praw.Ownership));
  const pool = [raw.PoolPrivateYN, praw.PoolPrivateYN, raw.PrivatePoolYN, praw.PrivatePoolYN].some((v) => v === true || v === "Y" || v === "Yes");
  return {
    mls: r.mlsNumber,
    status: r.mlsStatus ?? "",
    price: r.listPrice,
    // Older rows synced before the list date was read: count back from days on market.
    listDate: r.listDate ? r.listDate.toISOString() : r.dom != null ? new Date(Date.now() - r.dom * 86_400_000).toISOString() : null,
    address: streetOnly(r.property.streetAddress),
    city: r.property.city,
    zip: r.property.zip,
    county: r.property.county,
    beds: r.property.beds,
    baths: r.property.baths,
    sqft: r.property.sqft,
    lotSqft: r.property.lotSqft,
    yearBuilt: r.property.yearBuilt,
    subType: r.property.propertyType ?? str(raw.PropertySubType),
    pool,
    dom: r.dom ?? num(raw.DaysOnMarket),
    comingOn: r.mlsStatus === "Coming Soon" && str(raw.OnMarketDate) > new Date().toISOString().slice(0, 10) ? str(raw.OnMarketDate) : null,
    garage: num(raw.GarageSpaces),
    stories: num(raw.StoriesTotal) ?? num(praw.StoriesTotal) ?? num(raw.Stories),
    hoaMonthly,
    landLease,
    lotRent: landLease ? monthly(num(raw.LandLeaseAmount) ?? num(praw.LandLeaseAmount), str(raw.LandLeaseAmountFrequency)) : null,
    hoa: raw.AssociationYN === true || raw.AssociationYN === "Y" || hoaMonthly != null,
    carport: num(raw.CarportSpaces) ?? (/carport/i.test(parking) ? 1 : null),
    // ARMLS puts it in ParkingFeatures ("RV Gate"); older rows only have it in the remarks.
    rvGate: /rv\s*gate/i.test(parking) || /rv\s*gate/i.test(str(raw.PublicRemarks)),
    remarks: wholeSentences(str(raw.PublicRemarks) || str(raw.Remarks)),
    office: str(raw.ListOfficeName),
    latitude: r.property.latitude,
    longitude: r.property.longitude,
  };
}

/** Homes for sale that fit the search, newest first. `since` keeps only ones listed on or after it. */
export async function homesFor(s: HomeSearch, opts: { since?: Date; limit?: number } = {}): Promise<ListingFacts[]> {
  const area: Prisma.PropertyWhereInput[] = [
    ...s.cities.map((c) => ({ city: insensitive(c) })),
    ...s.counties.map((c) => ({ county: insensitive(c) })),
    ...s.zips.map((z) => ({ zip: { startsWith: z } })),
  ];
  if (!area.length) return [];
  const rows = await prisma.mlsListing.findMany({
    where: {
      mlsStatus: { in: FOR_SALE },
      ...(s.priceMin != null || s.priceMax != null ? { listPrice: { ...(s.priceMin != null ? { gte: s.priceMin } : {}), ...(s.priceMax != null ? { lte: s.priceMax } : {}) } } : {}),
      ...(opts.since ? { listDate: { gte: opts.since } } : {}),
      property: {
        OR: area,
        ...(s.bedsMin != null || s.bedsMax != null ? { beds: { ...(s.bedsMin != null ? { gte: s.bedsMin } : {}), ...(s.bedsMax != null ? { lte: s.bedsMax } : {}) } } : {}),
        ...(s.bathsMin != null || s.bathsMax != null ? { baths: { ...(s.bathsMin != null ? { gte: s.bathsMin } : {}), ...(s.bathsMax != null ? { lte: s.bathsMax } : {}) } } : {}),
        ...(s.lotMin != null || s.lotMax != null ? { lotSqft: { ...(s.lotMin != null ? { gte: s.lotMin } : {}), ...(s.lotMax != null ? { lte: s.lotMax } : {}) } } : {}),
        ...(s.sqftMin != null || s.sqftMax != null ? { sqft: { ...(s.sqftMin != null ? { gte: s.sqftMin } : {}), ...(s.sqftMax != null ? { lte: s.sqftMax } : {}) } } : {}),
      },
    },
    include: { property: true },
    orderBy: [{ listDate: "desc" }, { updatedAt: "desc" }],
    take: Math.min(400, (opts.limit ?? 60) * 3),
  });
  // Leased land (park homes) only shows to buyers who picked mobile homes and lot rent: see misfit.
  return rows.map(factsOf).filter((l) => !misfit(l, s)).slice(0, opts.limit ?? 60);
}

export async function homeByMls(mls: string): Promise<ListingFacts | null> {
  const r = await prisma.mlsListing.findUnique({ where: { mlsNumber: mls }, include: { property: true } });
  return r ? factsOf(r) : null;
}

/** Several listings at once (any status), for the admin's activity feed. */
export async function homesByMls(mlsNumbers: string[]): Promise<Record<string, ListingFacts>> {
  const ids = [...new Set(mlsNumbers)].filter((m) => /^[A-Za-z0-9-]{1,20}$/.test(m));
  if (!ids.length) return {};
  const rows = await prisma.mlsListing.findMany({ where: { mlsNumber: { in: ids } }, include: { property: true } });
  return Object.fromEntries(rows.map((r) => { const f = factsOf(r); return [f.mls, f]; }));
}

// ── Photos ───────────────────────────────────────────────────────────────────

// One hub_kv row per listing ("home_photo:<mls>"), read and written in batches: a single shared row grew past
// a megabyte and was rewritten on every page view.
type PhotoEntry = { at: number; urls: string[] };
const photoKey = (mls: string) => `home_photo:${mls}`;
const PHOTO_TTL = 12 * 3_600_000;
const MAX_PHOTOS = 30;
const SPARK_TIMEOUT = 8_000;

type ResoMedia = { MediaURL?: string; Order?: number; MediaCategory?: string; MediaType?: string };

/** Whether the feed takes $select alongside $expand (learned on the first try, so later batches ask once). */
let selectWorks: boolean | null = null;

async function fetchBatch(apiUrl: string, batch: string[], out: Record<string, string[]>) {
  const ids = batch.map((m) => `'${m.replace(/'/g, "''")}'`).join(",");
  const base = `${apiUrl}/Property?$filter=${encodeURIComponent(`ListingId in (${ids})`)}&$expand=Media&$top=20`;
  const get = (u: string) =>
    fetch(u, { headers: { Authorization: `Bearer ${process.env.RESO_ACCESS_TOKEN}`, Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(SPARK_TIMEOUT) });
  try {
    let res: Response | null = null;
    if (selectWorks !== false) {
      res = await get(`${base}&$select=ListingId,Media`);
      selectWorks = res.ok;
    }
    if (!res?.ok) res = await get(base);
    if (!res.ok) return;
    const body = (await res.json()) as { value?: { ListingId?: string; Media?: ResoMedia[] }[] };
    for (const p of body.value ?? []) {
      if (!p.ListingId) continue;
      out[p.ListingId] = (p.Media ?? [])
        .filter((m) => m.MediaURL && !/video|tour|document|pdf/i.test(`${m.MediaCategory ?? ""} ${m.MediaType ?? ""}`))
        .sort((a, b) => (a.Order ?? 0) - (b.Order ?? 0))
        .map((m) => m.MediaURL!)
        .slice(0, MAX_PHOTOS);
    }
  } catch {
    // Slow or down: no photos this time is a placeholder card, not a hung page.
  }
}

async function fetchPhotos(mlsNumbers: string[]): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = {};
  if (!isResoConfigured() || !mlsNumbers.length) return out;
  const apiUrl = (process.env.RESO_API_URL || DEFAULT_API_URL).replace(/\/$/, "");
  const batches: string[][] = [];
  for (let i = 0; i < mlsNumbers.length; i += 20) batches.push(mlsNumbers.slice(i, i + 20));
  // Four at a time instead of one after another.
  for (let i = 0; i < batches.length; i += 4) await Promise.all(batches.slice(i, i + 4).map((b) => fetchBatch(apiUrl, b, out)));
  return out;
}

/** Photo URLs (MLS originals) per MLS number, cached 12 hours. Listings the feed has no photos for map to []. */
export async function photosFor(mlsNumbers: string[]): Promise<Record<string, string[]>> {
  const ids = [...new Set(mlsNumbers)];
  if (!ids.length) return {};
  const now = Date.now();
  const rows = await kvGetMany<PhotoEntry>(ids.map(photoKey)).catch(() => ({}) as Record<string, PhotoEntry>);
  const cache: Record<string, PhotoEntry> = {};
  for (const m of ids) if (rows[photoKey(m)]) cache[m] = rows[photoKey(m)];
  const stale = ids.filter((m) => !cache[m] || now - cache[m].at > PHOTO_TTL);
  if (stale.length) {
    const fresh = await fetchPhotos(stale);
    const write: Record<string, PhotoEntry> = {};
    for (const m of stale) {
      // A listing the feed didn't answer for keeps its old photos (and is tried again next time).
      if (fresh[m]) write[photoKey(m)] = cache[m] = { at: now, urls: fresh[m] };
      else if (!cache[m]) cache[m] = { at: 0, urls: [] };
    }
    await kvSetMany(write).catch(() => {});
  }
  return Object.fromEntries(ids.map((m) => [m, cache[m]?.urls ?? []]));
}
