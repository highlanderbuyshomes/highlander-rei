import { prisma } from "@/lib/prisma";
import { loadListingDetail } from "@/lib/search/run-search";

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
  const raw = (listing.rawJson ?? {}) as Record<string, unknown>;
  const detail = await loadListingDetail(listing.propertyId, 70);
  return {
    mlsNumber,
    propertyId: listing.propertyId,
    streetAddress: listing.property.streetAddress,
    city: listing.property.city,
    county: listing.property.county ?? str(raw.CountyOrParish),
    zip: listing.property.zip,
    apn: str(raw.ParcelNumber),
    legal: str(raw.TaxLegalDescription),
    sewer: sewerOf(raw.Sewer),
    yearBuilt: typeof raw.YearBuilt === "number" ? raw.YearBuilt : Number(raw.YearBuilt) || null,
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
