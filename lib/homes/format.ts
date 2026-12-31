import type { ListingFacts } from "./search";

// How a listing reads on the buyer pages and emails. Pure, and safe in client components.
export const daysListed = (l: Pick<ListingFacts, "listDate">, now = Date.now()) =>
  l.listDate ? Math.max(0, Math.floor((now - Date.parse(l.listDate)) / 86_400_000)) : null;

/** Listed in the last week (and actually on the market). */
export const isNew = (l: Pick<ListingFacts, "listDate" | "status">, now = Date.now()) => {
  const d = daysListed(l, now);
  return l.status === "Active" && d != null && d <= 7;
};

const shortDate = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** "Listed today", "27 days on market", "On the market Jan 5". */
export function marketLine(l: Pick<ListingFacts, "listDate" | "status" | "comingOn">, now = Date.now()): string {
  if (l.status === "Coming Soon") return l.comingOn ? `On the market ${shortDate(l.comingOn)}` : "Coming soon";
  const d = daysListed(l, now);
  if (d == null) return "";
  return d === 0 ? "Listed today" : `${d} day${d === 1 ? "" : "s"} on market`;
}

/** "3 bd · 2.5 ba · 1,922 sq ft" */
export const factsLine = (l: Pick<ListingFacts, "beds" | "baths" | "sqft">) =>
  [l.beds != null ? `${l.beds} bd` : null, l.baths != null ? `${l.baths} ba` : null, l.sqft ? `${l.sqft.toLocaleString("en-US")} sq ft` : null].filter(Boolean).join(" · ");
