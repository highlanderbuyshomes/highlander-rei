import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { CONDITION_PHRASES, MOTIVATED_PHRASES, pgPhraseRegex } from "@/lib/distress";
import { plausibleBaths, plausibleBeds, plausibleDom, plausibleLevels, plausibleLotSqft, plausiblePrice, plausibleSqft, plausibleYearBuilt } from "./plausible";
import { RAW_KEYS } from "@/lib/integrations/reso-raw";
import { buildWhere } from "./build-query";
import { preparedReady } from "./prepared";
import { dwellingSql, normalizeDwelling, normalizeStatus, statusSql } from "./classify";
import type { ListingRecord, SearchFilters } from "./types";

function rawValue(raw: unknown, keys: string[]) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  for (const key of keys) {
    const value = record[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return null;
}

function rawNumber(raw: unknown, keys: string[]) {
  const value = rawValue(raw, keys);
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const parsed = Number(value.replace(/[^0-9.-]/g, ""));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function rawBoolean(raw: unknown, keys: string[]) {
  const value = rawValue(raw, keys);
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 1;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["yes", "y", "true", "1", "private"].includes(normalized)) return true;
    if (["no", "n", "false", "0", "none"].includes(normalized)) return false;
  }
  return null;
}

function rawString(raw: unknown, keys: string[]) {
  const value = rawValue(raw, keys);
  return typeof value === "string" ? value : null;
}

function rawLevels(raw: unknown) {
  const numeric = rawNumber(raw, ["Stories", "StoriesTotal", "NumberOfStories", "InteriorLevels"]);
  if (numeric != null) return numeric;
  const value = rawString(raw, ["Levels"]);
  if (!value) return null;
  const normalized = value.toLowerCase();
  if (normalized.includes("three")) return 3;
  if (normalized.includes("two")) return 2;
  if (normalized.includes("one") || normalized.includes("single")) return 1;
  return null;
}

// The MLS rawJson blobs are ~10KB each; pulling them for thousands of rows
// just to read a handful of keys made the old client-side page take 15s+.
// Postgres extracts only the keys the mapping below reads (plus the
// distress-language flag from remarks), and rows are reshaped to what the
// mapping expects.
const liteOf = (col: string) => Prisma.raw(`jsonb_strip_nulls(jsonb_build_object(${RAW_KEYS.map((k) => `'${k}', ${col}->'${k}'`).join(", ")}))`);
const remarksOf = (col: string) => Prisma.raw(`${col}->>'PublicRemarks', ${col}->>'Remarks', ${col}->>'MarketingRemarks', ${col}->>'description'`);

/**
 * Leading number of a text value. Bracket form on purpose: `$queryRaw`
 * templates are COOKED strings, so a backslash-dot would reach Postgres as a bare `.` (any
 * char) and "1,834" would capture "1,834" and blow up `::numeric`. Exactly one
 * capturing group (the decimal part is non-capturing).
 */
export const NUMERIC_PREFIX = "^(-?[0-9]+(?:[.][0-9]+)?)";
// Inlined as a literal (safe: no quotes in the pattern) so Postgres resolves
// substring(text from text) as the regex form rather than a bound-param guess.
const numPrefix = (expr: string) => Prisma.raw(`substring(${expr} from '${NUMERIC_PREFIX}')::float8`);
const srcKey = (k: string) => `src->>'${k}'`;
const propKey = (k: string) => `NULLIF(p."rawJson"->>'${k}', '')`;
const coalesceKeys = (keys: string[]) => keys.map((k) => srcKey(k)).join(", ");
const coalescePropKeys = (keys: string[]) => keys.map((k) => propKey(k)).join(", ");

const DWELLING_KEYS = ["PropertySubType", "PropertyType", "DwellingType"];
const POOL_KEYS = ["PoolPrivateYN", "PrivatePoolYN", "PrivatePool", "HasPool", "pool"];
const STORY_KEYS = ["Stories", "StoriesTotal", "NumberOfStories", "InteriorLevels"];

const poolCase = (txt: string) =>
  `CASE WHEN lower(${txt}) IN ('yes','y','true','1','private') THEN TRUE WHEN lower(${txt}) IN ('no','n','false','0','none') THEN FALSE END`;
const levelsText = (lv: string) =>
  `CASE WHEN lower(${lv}) LIKE '%three%' THEN 3 WHEN lower(${lv}) LIKE '%two%' THEN 2 WHEN lower(${lv}) LIKE '%one%' OR lower(${lv}) LIKE '%single%' THEN 1 END`;

// Per-key fallback from the listing/property `src` blob to Property.rawJson,
// mirroring rawString/rawBoolean/rawLevels(source) ?? rawX(propLite) in loadRowsByIds.
// Raw ARMLS text ("Single Family Residence", "Condominium"...) is bucketed into the
// Dwelling Type checkbox labels so the IN (...) filter matches.
export const DWELLING_SQL = dwellingSql(`COALESCE(NULLIF(p."propertyType", ''), ${coalesceKeys(DWELLING_KEYS)}, ${coalescePropKeys(DWELLING_KEYS)})`);
export const POOL_SQL = Prisma.raw(`COALESCE(${poolCase(`COALESCE(${coalesceKeys(POOL_KEYS)})`)}, ${poolCase(`COALESCE(${coalescePropKeys(POOL_KEYS)})`)})`);
export const LEVELS_SQL = Prisma.raw(`COALESCE(
  ${numPrefix(`COALESCE(${coalesceKeys(STORY_KEYS)})`).sql},
  ${levelsText(srcKey("Levels"))},
  ${numPrefix(`COALESCE(${coalescePropKeys(STORY_KEYS)})`).sql},
  ${levelsText(propKey("Levels"))})::float8`);
export const sqftSql = (col: string, keys: string[]) =>
  Prisma.raw(`COALESCE(${col}, ${keys.map((k) => numPrefix(srcKey(k)).sql).join(", ")})::float8`);

const num = (v: unknown): number | null => {
  if (v == null) return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
};

const CONDITION_REGEX = pgPhraseRegex(CONDITION_PHRASES);
const MOTIVATED_REGEX = pgPhraseRegex(MOTIVATED_PHRASES);

/** Leased land (park manufactured homes, leasehold) is never a Deal Search result. */
export const leasedLandSql = (src: string, prop: string) => Prisma.raw(`COALESCE(
  lower(COALESCE(${src}->>'LandLeaseYN', ${prop}->>'LandLeaseYN', '')) = 'true'
  OR lower(COALESCE(${src}->>'Ownership', ${prop}->>'Ownership', '')) = 'leasehold', false)`);

type CandidateRow = {
  id: string;
  status: string;
  price: number | null;
  closePrice: number | null;
  sqft: number | null;
  beds: number | null;
  yearBuilt: number | null;
  zip: string;
  subdivision: string | null;
  dwelling: string;
  dom: number | null;
  estimatedEquityPct: number | null;
  ownerOccupied: boolean | null;
  estimatedArv: number | null;
  originalListPrice: number | null;
  distress: boolean;
  motivated: boolean;
  latitude: number | null;
  longitude: number | null;
  address: string;
};

/**
 * Light candidates for scoring, pin placement, and pagination. The CTE
 * computes everything `buildWhere` needs to filter on (status, price, beds,
 * baths, sqft, lot, pool, levels, zip, dwelling, closed, mls, address, city)
 * from the raw JSON so the WHERE clause can run in SQL instead of on the
 * client; the outer SELECT only projects the columns `scoreDeals` and pins
 * actually use. Everything else on `ListingRecord` is defaulted to a
 * type-safe empty value here — the full display record for the current
 * page is loaded separately via `loadRowsByIds`.
 */
/**
 * Every Deal Search candidate with the columns `buildWhere` filters on and the light columns scoring and
 * pins use, computed from the raw MLS JSON. Deal Search reads it from the prepared `search_candidates`
 * view (lib/search/prepared.ts) when that's current, else runs it inline.
 */
export function candidateBaseSql(): Prisma.Sql {
  return Prisma.sql`
    WITH b AS (
      SELECT p.id,
        ${statusSql(`l."mlsStatus"`)} AS status,
        COALESCE(l."listPrice", p."estimatedValue") AS "listPrice",
        l."soldPrice" AS "closePrice",
        p.beds, p.baths, p."yearBuilt",
        ${sqftSql("p.sqft", ["LivingArea", "LivingAreaSqFt", "ApproxSQFT"])} AS sqft,
        ${sqftSql('p."lotSqft"', ["LotSizeSquareFeet", "LotSqFt", "LotSize"])} AS lot,
        p.zip, p.subdivision,
        ${DWELLING_SQL} AS dwelling,
        ${POOL_SQL} AS pool,
        ${LEVELS_SQL} AS levels,
        COALESCE(l."soldDate", p."lastSaleDate") AS closed,
        COALESCE(l."mlsNumber", 'PR-' || COALESCE(right(p.apn, 7), upper(right(p.id, 7)))) AS mls,
        p."streetAddress" AS address, p.city,
        l.dom,
        o."estimatedEquityPct", o."ownerOccupied",
        CASE WHEN p.source = 'reso' THEN NULL ELSE p."estimatedValue" END AS "estimatedArv",
        COALESCE(lower(COALESCE(src->>'PropertyType', '')) LIKE '%lease%' OR lower(COALESCE(src->>'PropertyType', '')) LIKE '%rental%', false) AS lease,
        ${numPrefix("COALESCE(src->>'OriginalListPrice', src->>'OriginalPrice', src->>'PreviousListPrice')")} AS "originalListPrice",
        COALESCE(${remarksOf('l."rawJson"')}, ${remarksOf('p."rawJson"')}) AS remarks,
        ${leasedLandSql("src", 'p."rawJson"')} AS "leasedLand",
        p.latitude, p.longitude
      FROM "Property" p
      LEFT JOIN LATERAL (SELECT * FROM "MlsListing" WHERE "propertyId" = p.id ORDER BY "updatedAt" DESC LIMIT 1) l ON true
      LEFT JOIN LATERAL (SELECT * FROM "PropertyOwner" WHERE "propertyId" = p.id ORDER BY "updatedAt" DESC LIMIT 1) o ON true
      CROSS JOIN LATERAL (SELECT COALESCE(l."rawJson", p."rawJson") AS src) s
    ), c AS (
      -- Closed rows are priced (and price-filtered) at what they sold for.
      SELECT b.*, CASE WHEN b.status = 'Closed' THEN COALESCE(b."closePrice", b."listPrice") ELSE b."listPrice" END AS price,
        COALESCE(b.remarks ~* ${CONDITION_REGEX}, false) AS distress,
        COALESCE(b.remarks ~* ${MOTIVATED_REGEX}, false) AS motivated
      FROM b
    )
    SELECT id, status, price, "closePrice", sqft, beds, baths, "yearBuilt", lot, zip, subdivision, dwelling, pool, levels, closed, mls, address, city,
      dom, "estimatedEquityPct", "ownerOccupied", "estimatedArv", "originalListPrice", distress, motivated, latitude, longitude
    FROM c WHERE c.lease IS NOT TRUE AND c."leasedLand" IS NOT TRUE AND c.status <> 'Deleted'`;
}

const CANDIDATE_COLS = Prisma.raw(`id, status, price, "closePrice", sqft, beds, "yearBuilt", zip, subdivision, dwelling, dom, "estimatedEquityPct", "ownerOccupied", "estimatedArv", "originalListPrice", distress, motivated, latitude, longitude, address`);

export async function loadCandidates(filters: SearchFilters): Promise<ListingRecord[]> {
  const where = buildWhere(filters);
  const prepared = (await preparedReady("candidates"))
    ? await prisma.$queryRaw<CandidateRow[]>`SELECT ${CANDIDATE_COLS} FROM search_candidates c WHERE ${where} ORDER BY c.id`.catch(() => null)
    : null;
  const rows = prepared ?? (await prisma.$queryRaw<CandidateRow[]>`WITH c AS (${candidateBaseSql()}) SELECT ${CANDIDATE_COLS} FROM c WHERE ${where} ORDER BY c.id`);

  return rows.map((r) => ({
    id: r.id,
    mlsNumber: "",
    status: r.status,
    listPrice: plausiblePrice(num(r.price)),
    closePrice: r.status === "Closed" ? plausiblePrice(num(r.closePrice)) : null,
    dom: plausibleDom(num(r.dom)),
    listDate: null,
    address: r.address,
    city: "",
    state: "",
    zip: r.zip,
    subdivision: r.subdivision,
    dwellingType: r.dwelling,
    beds: plausibleBeds(num(r.beds)),
    baths: null,
    sqft: plausibleSqft(num(r.sqft)),
    lotSqft: null,
    pool: null,
    interiorLevels: null,
    yearBuilt: plausibleYearBuilt(num(r.yearBuilt)),
    latitude: num(r.latitude),
    longitude: num(r.longitude),
    ownerName: null,
    estimatedEquityPct: num(r.estimatedEquityPct),
    ownerOccupied: r.ownerOccupied,
    estimatedArv: num(r.estimatedArv),
    originalListPrice: num(r.originalListPrice),
    remarks: null,
    distressSignal: r.distress,
    motivatedSignal: r.motivated,
    source: "",
  }));
}

type FullRow = {
  id: string; apn: string | null; streetAddress: string; city: string; state: string; zip: string;
  subdivision: string | null; propertyType: string | null; beds: number | null; baths: number | null;
  sqft: number | null; lotSqft: number | null; yearBuilt: number | null; latitude: number | null; longitude: number | null;
  estimatedValue: number | null; lastSaleDate: Date | string | null; source: string; propLite: unknown; distress: boolean; motivated: boolean;
  mlsNumber: string | null; mlsStatus: string | null; listPrice: number | null; dom: number | null;
  listDate: Date | string | null; soldDate: Date | string | null; soldPrice: number | null; listSource: string | null; listLite: unknown;
  ownerFullName: string | null; ownerFirstName: string | null; ownerLastName: string | null;
  estimatedEquityPct: number | null; ownerOccupied: boolean | null;
};

const toDate = (v: Date | string | null) => (v ? new Date(v) : null);

/**
 * Full display record for a specific page of ids (the same mapping the old
 * client-side page applied to every row, now scoped to just the page being
 * rendered). Order follows `ids`, matching the caller's already-sorted list.
 */
export async function loadRowsByIds(ids: string[]): Promise<ListingRecord[]> {
  if (ids.length === 0) return [];
  const rows = await prisma.$queryRaw<FullRow[]>`
    SELECT p.id, p.apn, p."streetAddress", p.city, p.state, p.zip, p.subdivision, p."propertyType",
           p.beds, p.baths, p.sqft, p."lotSqft", p."yearBuilt", p.latitude, p.longitude,
           p."estimatedValue", p."lastSaleDate", p.source,
           ${liteOf('p."rawJson"')} AS "propLite",
           COALESCE(COALESCE(${remarksOf('l."rawJson"')}, ${remarksOf('p."rawJson"')}) ~* ${CONDITION_REGEX}, false) AS distress,
           COALESCE(COALESCE(${remarksOf('l."rawJson"')}, ${remarksOf('p."rawJson"')}) ~* ${MOTIVATED_REGEX}, false) AS motivated,
           l."mlsNumber", l."mlsStatus", l."listPrice", l.dom, l."listDate", l."soldDate", l."soldPrice", l.source AS "listSource",
           ${liteOf('COALESCE(l."rawJson", p."rawJson")')} AS "listLite",
           o."fullName" AS "ownerFullName", o."firstName" AS "ownerFirstName", o."lastName" AS "ownerLastName",
           o."estimatedEquityPct", o."ownerOccupied"
    FROM "Property" p
    LEFT JOIN LATERAL (SELECT * FROM "MlsListing" WHERE "propertyId" = p.id ORDER BY "updatedAt" DESC LIMIT 1) l ON true
    LEFT JOIN LATERAL (SELECT * FROM "PropertyOwner" WHERE "propertyId" = p.id ORDER BY "updatedAt" DESC LIMIT 1) o ON true
    WHERE p.id IN (${Prisma.join(ids)})`;

  const byId = new Map(rows.map((r) => [r.id, r]));
  const ordered = ids.map((id) => byId.get(id)).filter((r): r is FullRow => r != null);

  return ordered.map((r) => {
    const source = r.mlsNumber ? r.listLite : r.propLite;
    const closedDate = toDate(r.soldDate) ?? toDate(r.lastSaleDate);

    return {
      id: r.id,
      mlsNumber: r.mlsNumber ?? `PR-${r.apn?.slice(-7) ?? r.id.slice(-7).toUpperCase()}`,
      status: r.mlsStatus ?? "Off Market",
      closePrice: normalizeStatus(r.mlsStatus) === "Closed" ? plausiblePrice(num(r.soldPrice)) : null,
      closedDate: closedDate?.toISOString() ?? null,
      listPrice: plausiblePrice(num(r.listPrice) ?? num(r.estimatedValue)),
      dom: plausibleDom(num(r.dom)),
      listDate: toDate(r.listDate)?.toISOString() ?? null,
      address: r.streetAddress,
      city: r.city,
      state: r.state,
      zip: r.zip,
      subdivision: r.subdivision,
      dwellingType: normalizeDwelling(r.propertyType || rawString(source, ["PropertySubType", "PropertyType", "DwellingType"]) || rawString(r.propLite, ["PropertySubType", "PropertyType", "DwellingType"])),
      beds: plausibleBeds(num(r.beds)),
      baths: plausibleBaths(num(r.baths)),
      sqft: plausibleSqft(num(r.sqft) ?? rawNumber(source, ["LivingArea", "LivingAreaSqFt", "ApproxSQFT"])),
      lotSqft: plausibleLotSqft(num(r.lotSqft) ?? rawNumber(source, ["LotSizeSquareFeet", "LotSqFt", "LotSize"])),
      pool: rawBoolean(source, ["PoolPrivateYN", "PrivatePoolYN", "PrivatePool", "HasPool", "pool"]) ?? rawBoolean(r.propLite, ["PoolPrivateYN", "PrivatePoolYN", "PrivatePool", "HasPool", "pool"]),
      interiorLevels: plausibleLevels(rawLevels(source) ?? rawLevels(r.propLite)),
      yearBuilt: plausibleYearBuilt(num(r.yearBuilt)),
      latitude: num(r.latitude),
      longitude: num(r.longitude),
      ownerName: r.ownerFullName ?? ([r.ownerFirstName, r.ownerLastName].filter(Boolean).join(" ") || null),
      estimatedEquityPct: num(r.estimatedEquityPct),
      ownerOccupied: r.ownerOccupied ?? null,
      estimatedArv: r.source === "reso" ? null : num(r.estimatedValue),
      originalListPrice: rawNumber(source, ["OriginalListPrice", "OriginalPrice", "PreviousListPrice"]),
      distressSignal: r.distress,
      motivatedSignal: r.motivated,
      source: r.listSource ?? r.source,
    };
  });
}
