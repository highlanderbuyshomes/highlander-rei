// What the MLS last said about each on-market offer's listing, keyed by agreement id. Written by listing-watch.ts.
import { kvGet, kvSet } from "@/lib/hub/db";
import type { ListingStatus } from "./offer-status";

export type ListingWatch = {
  mlsNumber: string;
  status: ListingStatus;
  /** The MLS's own wording, e.g. "Active Under Contract". */
  raw: string;
  listPrice: number | null;
  checkedAt: string;
  changedAt: string;
  history: { from: ListingStatus; to: ListingStatus; at: string }[];
  /** Set when the listing fell out of contract (back to Active); cleared when dismissed. */
  backOnMarket?: { at: string; from: ListingStatus; notifiedAt?: string; dismissedAt?: string };
};

const KEY = "offer_listing_watch";

export async function loadListingWatch(): Promise<Record<string, ListingWatch>> {
  const saved = await kvGet<Record<string, ListingWatch>>(KEY).catch(() => null);
  return saved && typeof saved === "object" ? saved : {};
}

export const saveListingWatch = (all: Record<string, ListingWatch>) => kvSet(KEY, all);
