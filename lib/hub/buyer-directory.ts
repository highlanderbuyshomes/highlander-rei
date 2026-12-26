/**
 * The contact record List View, Pipeline and Inbox draw (copied from the THC admin's src/lib/buyer-directory.ts).
 * Every record comes from the board's GHL copy (lib/hub/ghl-buyers.ts) plus what was typed in the admin.
 */

export type BuyerDeal = { id: string; address: string; closedOn: string | null };

export type DirectoryBuyer = {
  id: string;
  /** Their GHL contact (the record both Buyers views edit); null = not in GHL yet. */
  contactId?: string | null;
  name: string;
  /** Business name (GHL company). */
  company: string | null;
  contact: string | null;
  vip: boolean;
  phone: string | null;
  email: string | null;
  states: string[];
  counties: string[];
  cities: string[];
  /** GHL tags, lowercase (searchable). */
  tags: string[];
  funding: string | null;
  closeTime: string | null;
  titleCompany: string | null;
  minBeds: number | null;
  minBaths: number | null;
  minSqft: number | null;
  maxSqft: number | null;
  minYear: number | null;
  notes: string;
  deals: BuyerDeal[];
  dealsLastYear: string | null;
  proofOfFunds: string | null;
  strategies: string[];
  propertyTypes: string[];
  priceRanges: string[];
  createdAt: number;
  /** The board card's stage (GHL pipeline stage id). */
  stageId?: string | null;
  /** The board card's name in GHL (Sellers: the property address). */
  oppName?: string | null;
  /** The contact's mailing address. */
  address?: string | null;
  /** The contact's lead source in GHL. */
  source?: string | null;
};
