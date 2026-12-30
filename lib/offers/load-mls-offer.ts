import { prisma } from "@/lib/prisma";
import { loadListingDetail } from "@/lib/search/run-search";
import { fetchResoListing, isResoConfigured } from "@/lib/integrations/reso";
import { joinOwners, lookupCountyParcel } from "./county-parcel";

export type MlsOfferPrefill = {
  mlsNumber: string;
  propertyId: string;
  streetAddress: string;
  city: string;
  county: string;
  zip: string;
  /** Assessor's parcel number and legal description, when the MLS feed has them. */
  apn: string;
  legal: string;
  /** Owner of record, when the MLS record carries it (ARMLS tax data). */
  sellers: string;
  /** Each owner on its own, for Seller 1 / Seller 2 signers. */
  owners: string[];
  /** Year built and HOA, for the 1f addenda (lead-based paint before 1978; H.O.A.). */
  yearBuilt: number | null;
  hoa: boolean | null;
  /** 6f: what the listing says the home is on. */
  sewer: "sewer" | "septic" | "";
  /** Seller's broker codes for 9a. */
  listAgentMls: string;
  listAgentLicense: string;
  listOfficeMls: string;
  listPrice: number | null;
  status: string | null;
  listAgent: string;
  listOffice: string;
  listAgentPhone: string;
  listAgentEmail: string;
  arv: number | null;
  arvRangePct: number | null;
  conservativeArv: number | null;
  asIs: number | null;
};

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** The first non-empty value among keys, as text. */
export function firstOf(raw: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    const v = raw[k];
    if (typeof v === "string" && v.trim()) return v.trim();
    if (typeof v === "number") return String(v);
  }
  return "";
}

/**
 * Owner name(s) from an MLS record's tax fields. Feeds name them differently (OwnerName, Owner1Name, TaxOwnerName,
 * SellerName...); "Ownership" (fee simple / leasehold) is not a name.
 */
export function ownerOf(raw: Record<string, unknown>): string {
  const names: string[] = [];
  for (const [k, v] of Object.entries(raw)) {
    if (!/^(tax)?(owner|seller)\d*(full)?name\d*$/i.test(k)) continue;
    if (typeof v === "string" && v.trim() && !names.includes(v.trim())) names.push(v.trim());
  }
  return names.join(" & ");
}

/** RESO Sewer (a list like ["Public Sewer"] or ["Septic Tank"]) as the contract's 6f box. */
export function sewerOf(v: unknown): "sewer" | "septic" | "" {
  const s = (Array.isArray(v) ? v.join(" ") : typeof v === "string" ? v : "").toLowerCase();
  if (/septic/.test(s)) return "septic";
  if (/sewer/.test(s)) return "sewer";
  return "";
}

/** What an MLS offer can fill from the listing itself, plus the numbers to price it. */
export async function loadMlsOfferPrefill(mlsNumber: string): Promise<MlsOfferPrefill | null> {
  const listing = await prisma.mlsListing.findUnique({
    where: { mlsNumber },
    select: { mlsStatus: true, listPrice: true, rawJson: true, propertyId: true, agent: { select: { fullName: true, phone: true, email: true, brokerageName: true } }, property: { select: { streetAddress: true, city: true, county: true, zip: true } } },
  });
  if (!listing) return null;
  // The hourly sync stores only a slim slice of each listing, so read the full record live for APN, legal description,
  // owner, year built, HOA, sewer and the listing agent's MLS codes. Falls back to the stored slice.
  const live = isResoConfigured() ? await fetchResoListing(mlsNumber).catch(() => null) : null;
  const raw = { ...((listing.rawJson ?? {}) as Record<string, unknown>), ...(live ?? {}) } as Record<string, unknown>;
  const mlsApn = firstOf(raw, ["ParcelNumber", "TaxParcelNumber", "APN", "AssessorParcelNumber"]);
  // The MLS feed has no owner names: the seller(s), and anything else it lacks, come from the county assessor.
  const county = (listing.property.county ?? str(raw.CountyOrParish)).toLowerCase();
  const [detail, parcel] = await Promise.all([
    loadListingDetail(listing.propertyId, 70),
    !county || county.includes("maricopa")
      ? lookupCountyParcel({ apn: mlsApn, street: listing.property.streetAddress, zip: listing.property.zip }).catch(() => null)
      : Promise.resolve(null),
  ]);
  const mlsOwner = ownerOf(raw);
  const owners = parcel?.owners.length ? parcel.owners : mlsOwner ? [mlsOwner] : [];
  const mlsYear = typeof raw.YearBuilt === "number" ? raw.YearBuilt : Number(raw.YearBuilt) || null;
  return {
    mlsNumber,
    propertyId: listing.propertyId,
    streetAddress: listing.property.streetAddress,
    city: listing.property.city,
    county: listing.property.county ?? str(raw.CountyOrParish),
    zip: listing.property.zip,
    apn: mlsApn || parcel?.apn || "",
    legal: firstOf(raw, ["TaxLegalDescription", "LegalDescription", "Legal", "TaxLegal"]) || parcel?.legal || "",
    sellers: joinOwners(owners),
    owners,
    sewer: sewerOf(raw.Sewer),
    yearBuilt: mlsYear ?? parcel?.yearBuilt ?? null,
    hoa: typeof raw.AssociationYN === "boolean" ? raw.AssociationYN : null,
    listAgentMls: str(raw.ListAgentMlsId),
    listAgentLicense: str(raw.ListAgentStateLicense),
    listOfficeMls: str(raw.ListOfficeMlsId),
    listPrice: listing.listPrice,
    status: listing.mlsStatus,
    listAgent: listing.agent?.fullName || str(raw.ListAgentFullName),
    listOffice: listing.agent?.brokerageName || str(raw.ListOfficeName),
    listAgentPhone: listing.agent?.phone || str(raw.ListAgentDirectPhone),
    listAgentEmail: listing.agent?.email || str(raw.ListAgentEmail),
    arv: detail?.arv ?? null,
    arvRangePct: detail?.arvRangePct ?? null,
    conservativeArv: detail?.conservativeArv ?? null,
    asIs: detail?.asIs?.value ?? null,
  };
}
