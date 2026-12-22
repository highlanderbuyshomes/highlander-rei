/**
 * The buyer record both Pipeline views draw (copied from the THC admin's src/lib/buyer-directory.ts).
 * THC also mirrored a REsimpli buyer directory here; Highlander has no REsimpli, so every record comes from
 * the board's GHL copy (src: lib/hub/ghl-buyers.ts) and the directory is always empty. The REsimpli-shaped
 * fields stay on the type so the copied screens compile unchanged; they are simply empty.
 */

export type BuyerDeal = { id: string; address: string; closedOn: string | null };

export type DirectoryBuyer = {
  id: string;
  /** Their GHL contact (the record both Buyers views edit); null = not in GHL yet. */
  contactId?: string | null;
  name: string;
  /** Business name typed on the card (THC also fell back to REsimpli's). */
  company: string | null;
  rsCompany: string | null;
  contact: string | null;
  vip: boolean;
  phone: string | null;
  email: string | null;
  states: string[];
  counties: string[];
  cities: string[];
  /** REsimpli tags, lowercase (searchable). */
  tags: string[];
  /** Hand-entered value wins over REsimpli's. */
  funding: string | null;
  closeTime: string | null;
  titleCompany: string | null;
  minBeds: number | null;
  minBaths: number | null;
  minSqft: number | null;
  maxSqft: number | null;
  minYear: number | null;
  notes: string;
  rsDeals: number;
  deals: BuyerDeal[];
  dealsLastYear: string | null;
  proofOfFunds: string | null;
  strategies: string[];
  propertyTypes: string[];
  priceRanges: string[];
  createdAt: number;
  /** REsimpli stage id. */
  stage: string;
};

/** No REsimpli directory in Highlander: GHL records only. */
export async function listDirectory(): Promise<{ buyers: DirectoryBuyer[]; syncedAt: number }> {
  return { buyers: [], syncedAt: 0 };
}
