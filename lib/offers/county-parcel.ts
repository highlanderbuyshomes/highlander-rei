/**
 * Owner of record, APN, legal description and year built from the Maricopa County Assessor's public parcel layer
 * (no key needed). The MLS feed doesn't carry owner names, so offers read the seller(s) from here.
 */

const PARCELS = "https://gis.mcassessor.maricopa.gov/arcgis/rest/services/Parcels/MapServer/0/query";
const FIELDS = ["APN", "APN_DASH", "OWNER_NAME", "SUBNAME", "LOT_NUM", "BLOCK", "TRACT", "MCR_BOOK", "MCR_PAGE", "CONST_YEAR"];

export type CountyParcel = {
  apn: string;
  /** Each owner, formatted for a contract: "Doris M. Palmer, Trustee". */
  owners: string[];
  /** The assessor's own text: "PALMER DORIS M TR/RALPH L TR". */
  ownerRaw: string;
  legal: string;
  yearBuilt: number | null;
};

const SUFFIX: Record<string, string> = { JR: "Jr.", SR: "Sr.", II: "II", III: "III", IV: "IV" };
const ROLE: Record<string, string> = { TR: "Trustee", TRS: "Trustees", TRUSTEE: "Trustee", TRUSTEES: "Trustees" };
const ENTITY = /\b(LLC|L\.L\.C|INC|CORP|CORPORATION|COMPANY|CO|LP|LLP|LTD|TRUST|BANK|ASSOCIATION|ASSN|HOLDINGS|PROPERTIES|INVESTMENTS|FUND|CHURCH|ESTATE|CITY|STATE|COUNTY|PARTNERS|PARTNERSHIP|HOMES|GROUP|ENTERPRISES|REVOCABLE|LIVING)\b/;

const title = (w: string) => (w.length === 1 ? `${w}.` : w.toLowerCase().replace(/(^|[-'])([a-z])/g, (_, p: string, c: string) => p + c.toUpperCase()));
const titleWords = (s: string) =>
  s.split(/\s+/).filter(Boolean).map((w) => (/^(LLC|LP|LLP|INC|II|III|IV)$/.test(w) ? w : w.length <= 1 ? w : title(w))).join(" ");

/**
 * Splits the assessor's OWNER_NAME into contract-ready names. Owners are separated by "/"; each is LAST FIRST MIDDLE,
 * and a later owner given only first names shares the earlier owner's last name ("PALMER DORIS M TR/RALPH L TR").
 * Companies and trusts are kept whole.
 */
export function parseOwners(raw: string): string[] {
  const parts = raw.toUpperCase().replace(/\s+/g, " ").split("/").map((s) => s.trim()).filter(Boolean);
  const out: string[] = [];
  let lastName = "";
  for (const part of parts) {
    if (ENTITY.test(part)) {
      out.push(titleWords(part.replace(/\bETAL\b|\bET AL\b/g, "").trim()));
      continue;
    }
    const words = part.replace(/\bETAL\b|\bET AL\b/g, "").replace(/[.,]/g, " ").split(" ").filter(Boolean);
    const roles = words.filter((w) => ROLE[w]).map((w) => ROLE[w]);
    const suffix = words.filter((w) => SUFFIX[w]).map((w) => SUFFIX[w]);
    const names = words.filter((w) => !ROLE[w] && !SUFFIX[w]);
    if (names.length === 0) continue;
    // Two or more full words (not initials) means this owner names their own last name first.
    const fullWords = names.filter((w) => w.length > 1).length;
    let last: string, given: string[];
    if (out.length > 0 && lastName && fullWords < 2) {
      last = lastName;
      given = names;
    } else {
      last = names[0];
      given = names.slice(1);
      lastName = last;
    }
    const name = [...given.map(title), title(last), ...suffix].join(" ");
    out.push(roles.length ? `${name}, ${roles[0]}` : name);
  }
  return out;
}

/** "A", "A and B", "A, B and C". */
export const joinOwners = (owners: string[]) =>
  owners.length <= 2 ? owners.join(" and ") : `${owners.slice(0, -1).join(", ")} and ${owners[owners.length - 1]}`;

/** The legal description as Arizona contracts write it, from the plat fields. Empty without a lot and subdivision. */
export function legalFrom(a: Record<string, unknown>): string {
  const s = (k: string) => (typeof a[k] === "string" ? (a[k] as string).trim() : "");
  const lot = s("LOT_NUM"), sub = s("SUBNAME"), book = s("MCR_BOOK"), page = s("MCR_PAGE");
  if (!lot || !sub) return "";
  const parts = [`Lot ${lot}`];
  if (s("BLOCK")) parts.push(`Block ${s("BLOCK")}`);
  if (s("TRACT")) parts.push(`Tract ${s("TRACT")}`);
  const plat = book && page ? `, according to Book ${book} of Maps, Page ${page}` : "";
  return `${parts.join(", ")}, ${sub}${plat}, records of Maricopa County, Arizona`;
}

const STREET_TYPES = new Set(["AVE", "AVENUE", "ST", "STREET", "DR", "DRIVE", "RD", "ROAD", "LN", "LANE", "WAY", "CT", "COURT", "BLVD", "BOULEVARD", "PL", "PLACE", "CIR", "CIRCLE", "TER", "TERRACE", "TRL", "TRAIL", "PKWY", "PARKWAY", "LOOP", "PASS", "HWY", "PATH", "RUN", "XING", "SQ"]);
const DIRS = new Set(["N", "S", "E", "W", "NE", "NW", "SE", "SW", "NORTH", "SOUTH", "EAST", "WEST"]);

/** "10317 W ANDOVER Avenue" → { num: "10317", name: "ANDOVER" }. */
export function splitStreet(street: string): { num: string; name: string } | null {
  const words = street.toUpperCase().replace(/[.,#]/g, " ").split(/\s+/).filter(Boolean);
  const num = words.shift();
  if (!num || !/^\d+$/.test(num)) return null;
  if (words.length > 1 && DIRS.has(words[0])) words.shift();
  const unit = words.findIndex((w) => w === "UNIT" || w === "APT" || w === "STE");
  if (unit >= 0) words.splice(unit);
  if (words.length > 1 && STREET_TYPES.has(words[words.length - 1])) words.pop();
  if (words.length > 1 && DIRS.has(words[words.length - 1])) words.pop();
  return words.length ? { num, name: words.join(" ") } : null;
}

const quote = (s: string) => `'${s.replace(/'/g, "''")}'`;

async function query(where: string): Promise<Record<string, unknown>[]> {
  const url = `${PARCELS}?${new URLSearchParams({ where, outFields: FIELDS.join(","), returnGeometry: "false", f: "json" })}`;
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!res.ok) return [];
  const d = (await res.json()) as { features?: { attributes: Record<string, unknown> }[] };
  return (d.features ?? []).map((f) => f.attributes);
}

/** By APN when there is one, else by street number, street name and ZIP. Null when not found or not in Maricopa. */
export async function lookupCountyParcel(input: { apn?: string; street: string; zip: string }): Promise<CountyParcel | null> {
  let rows: Record<string, unknown>[] = [];
  const apn = (input.apn ?? "").replace(/[^0-9A-Za-z]/g, "").toUpperCase();
  if (apn) rows = await query(`APN = ${quote(apn)}`);
  if (!rows.length) {
    const st = splitStreet(input.street);
    const zip = input.zip.trim().slice(0, 5);
    if (!st || !/^\d{5}$/.test(zip)) return null;
    rows = await query(`PHYSICAL_STREET_NUM = ${quote(st.num)} AND PHYSICAL_STREET_NAME = ${quote(st.name)} AND PHYSICAL_ZIP = ${quote(zip)}`);
    if (rows.length !== 1) return null; // none, or several parcels (units): don't guess
  }
  const a = rows[0];
  const ownerRaw = typeof a.OWNER_NAME === "string" ? a.OWNER_NAME.trim() : "";
  const year = Number(a.CONST_YEAR);
  return {
    apn: typeof a.APN_DASH === "string" ? a.APN_DASH : String(a.APN ?? ""),
    owners: ownerRaw ? parseOwners(ownerRaw) : [],
    ownerRaw,
    legal: legalFrom(a),
    yearBuilt: Number.isFinite(year) && year > 1800 ? year : null,
  };
}
