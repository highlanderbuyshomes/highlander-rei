/**
 * Two separate statuses for every offer:
 *  - Deal status: where the deal stands for Highlander (Offer made → Under contract → Deal assigned → Closed). Set by hand,
 *    stored on the agreement as customFields.dealStatus; until set it follows the pipeline stage.
 *  - Listing status: what the MLS says about the listing (Active, Under contract, Pending, Closed, Off market).
 *    Checked against the MLS feed by /api/cron/offer-listing-status; see listing-watch.ts.
 */
import type { PipelineStage } from "@/app/admin/(protected)/offers/pipeline";

export type DealStatus = "offer_made" | "under_contract" | "assigned" | "closed";
export const DEAL_STATUSES: DealStatus[] = ["offer_made", "under_contract", "assigned", "closed"];
export const DEAL_LABELS: Record<DealStatus, string> = {
  offer_made: "Offer made",
  under_contract: "Under contract",
  assigned: "Deal assigned",
  closed: "Closed",
};
export const isDealStatus = (v: unknown): v is DealStatus => typeof v === "string" && (DEAL_STATUSES as string[]).includes(v);

/** The stored deal status, or one read off the pipeline stage when none has been set. */
export function dealStatusOf(stored: unknown, stage: PipelineStage): DealStatus {
  if (isDealStatus(stored)) return stored;
  if (stage === "accepted" || stage === "signed") return "under_contract";
  if (stage === "closed") return "closed";
  return "offer_made";
}

export type ListingStatus = "active" | "under_contract" | "pending" | "closed" | "off_market" | "unknown";
export const LISTING_STATUSES: Exclude<ListingStatus, "unknown">[] = ["active", "under_contract", "pending", "closed", "off_market"];
export const LISTING_LABELS: Record<ListingStatus, string> = {
  active: "Active",
  under_contract: "Under contract",
  pending: "Pending",
  closed: "Closed",
  off_market: "Off market",
  unknown: "Not checked",
};
export const isListingStatus = (v: unknown): v is ListingStatus => typeof v === "string" && v in LISTING_LABELS;

/** RESO StandardStatus (ARMLS via Spark) → our listing status. */
export function listingStatusFrom(standardStatus: string | undefined | null): ListingStatus {
  const s = (standardStatus ?? "").toLowerCase().trim();
  if (!s) return "unknown";
  if (s === "active" || s === "coming soon") return "active";
  if (s.includes("under contract") || s === "ucb" || s === "ccbs") return "under_contract";
  if (s.includes("pending")) return "pending";
  if (s === "closed" || s === "sold") return "closed";
  return "off_market"; // Canceled, Expired, Withdrawn, Hold, Delete, Incomplete
}

export const inContract = (s: ListingStatus) => s === "under_contract" || s === "pending";

/** True when a listing went from under contract or pending back to active: the other buyer's deal fell apart. */
export const fellOutOfContract = (from: ListingStatus, to: ListingStatus) => inContract(from) && to === "active";

/**
 * Whose contract it is. Our deal status says whether we're the buyer under contract; otherwise someone else is.
 */
export function contractHolder(listing: ListingStatus, deal: DealStatus): "us" | "other" | null {
  if (!inContract(listing)) return null;
  return deal === "offer_made" ? "other" : "us";
}
