import { prisma } from "@/lib/prisma";
import { fetchResoListing, isResoConfigured, type ResoListing } from "@/lib/integrations/reso";

export type ListingAgent = { role: "Listing agent" | "Co-listing agent"; name: string; phone: string | null; email: string | null; office: string | null };

export type MortgageInfo = {
  /** Public-record estimate (Propwire import): the home's estimated value and the owner's equity. */
  estimatedValue: number | null;
  estimatedEquity: number | null;
  estimatedEquityPct: number | null;
  /** Value − equity; 0 when free and clear. Null when there's nothing to go on. */
  estimatedOwed: number | null;
  freeAndClear: boolean | null;
  /** Loan / lien lines found in the public record and the MLS listing, as label → value. */
  lines: { label: string; value: string; source: "Public record" | "MLS" }[];
};

export type ListingExtras = { agents: ListingAgent[]; mortgage: MortgageInfo; mlsError?: string };

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null);
const firstOf = (l: Record<string, unknown>, keys: string[]) => {
  for (const k of keys) {
    const v = str(l[k]);
    if (v) return v;
  }
  return null;
};

/** Listing + co-listing agent from an MLS record (prefers a direct / cell phone over the office line). */
export function agentsFrom(l: Record<string, unknown>): ListingAgent[] {
  const out: ListingAgent[] = [];
  for (const [prefix, role, officePrefix] of [
    ["ListAgent", "Listing agent", "ListOffice"],
    ["CoListAgent", "Co-listing agent", "CoListOffice"],
  ] as const) {
    const name = firstOf(l, [`${prefix}FullName`]) ?? ([str(l[`${prefix}FirstName`]), str(l[`${prefix}LastName`])].filter(Boolean).join(" ") || null);
    if (!name) continue;
    out.push({
      role,
      name,
      phone: firstOf(l, [`${prefix}DirectPhone`, `${prefix}CellPhone`, `${prefix}MobilePhone`, `${prefix}PreferredPhone`, `${prefix}OfficePhone`, `${officePrefix}Phone`]),
      email: firstOf(l, [`${prefix}Email`]),
      office: firstOf(l, [`${officePrefix}Name`]),
    });
  }
  return out;
}

const LOAN_KEY = /mortgage|loan|lien|lender|encumb|assum|free.?(and.?)?clear|equity|balance|financ|existing.?1st|existing.?2nd|carryback|seller.?carry/i;
const SKIP_KEY = /^(ListAgent|CoListAgent|BuyerAgent|BuyerFinancing)|estimatedEquity(Percentage)?$/i;

/** Loan-ish fields in a record, labelled from their keys ("ExistingFirstLoanType" → "Existing First Loan Type"). */
export function loanLines(rec: Record<string, unknown> | null | undefined, source: "Public record" | "MLS") {
  if (!rec || typeof rec !== "object") return [];
  const out: MortgageInfo["lines"] = [];
  for (const [k, v] of Object.entries(rec)) {
    if (!LOAN_KEY.test(k) || SKIP_KEY.test(k)) continue;
    const value = Array.isArray(v) ? v.filter((x) => typeof x === "string" || typeof x === "number").join(", ") : typeof v === "boolean" ? (v ? "Yes" : "No") : str(v);
    if (!value) continue;
    const label = k.replace(/[_.]+/g, " ").replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/\b\w/g, (c) => c.toUpperCase()).trim();
    out.push({ label, value, source });
  }
  return out.slice(0, 20);
}

export function mortgageFrom(value: number | null, equity: number | null, pct: number | null, lines: MortgageInfo["lines"]): MortgageInfo {
  const eq = equity ?? (value != null && pct != null ? (value * pct) / 100 : null);
  const owed = value != null && eq != null ? Math.max(0, Math.round(value - eq)) : null;
  const freeAndClear = pct != null ? pct >= 99.5 : owed != null ? owed === 0 : null;
  return { estimatedValue: value, estimatedEquity: eq != null ? Math.round(eq) : null, estimatedEquityPct: pct, estimatedOwed: freeAndClear ? 0 : owed, freeAndClear, lines };
}

const cache = new Map<string, { at: number; v: ListingExtras }>();

/** The listing's agents (live from the MLS) and what's owed on it (public-record estimate). Cached 10 minutes. */
export async function loadListingExtras(propertyId: string): Promise<ListingExtras | null> {
  const hit = cache.get(propertyId);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.v;

  const property = await prisma.property.findUnique({
    where: { id: propertyId },
    select: {
      estimatedValue: true,
      mlsListings: { orderBy: { updatedAt: "desc" }, take: 1, select: { mlsNumber: true, rawJson: true, agent: { select: { fullName: true, phone: true, email: true } } } },
      owners: { orderBy: { updatedAt: "desc" }, take: 1, select: { estimatedEquity: true, estimatedEquityPct: true, rawJson: true } },
    },
  });
  if (!property) return null;
  const listing = property.mlsListings[0];
  const owner = property.owners[0];

  let live: ResoListing | null = null;
  let mlsError: string | undefined;
  if (listing?.mlsNumber && isResoConfigured()) {
    live = await fetchResoListing(listing.mlsNumber).catch((e: Error) => {
      mlsError = e.message.slice(0, 200);
      return null;
    });
  }
  const stored = (listing?.rawJson ?? {}) as Record<string, unknown>;
  let agents = agentsFrom(live ?? stored);
  // Nothing live: the listing agent saved at sync time.
  if (!agents.length && listing?.agent?.fullName) {
    agents = [{ role: "Listing agent", name: listing.agent.fullName, phone: listing.agent.phone, email: listing.agent.email, office: str(stored.ListOfficeName) }];
  }

  const lines = [...loanLines(owner?.rawJson as Record<string, unknown> | null, "Public record"), ...loanLines(live ?? stored, "MLS")];
  const v: ListingExtras = {
    agents,
    mortgage: mortgageFrom(property.estimatedValue ?? null, owner?.estimatedEquity ?? null, owner?.estimatedEquityPct ?? null, lines),
    ...(mlsError ? { mlsError } : {}),
  };
  cache.set(propertyId, { at: Date.now(), v });
  return v;
}
