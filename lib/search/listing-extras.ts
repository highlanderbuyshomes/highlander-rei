import { prisma } from "@/lib/prisma";
import { fetchResoListing, isResoConfigured, type ResoListing } from "@/lib/integrations/reso";

export type ListingAgent = { role: "Listing agent" | "Co-listing agent"; name: string; phone: string | null; email: string | null; office: string | null };

export type ListingExtras = { agents: ListingAgent[]; mlsError?: string };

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

const cache = new Map<string, { at: number; v: ListingExtras }>();

/** The listing's agents, live from the MLS. Cached 10 minutes. */
export async function loadListingExtras(propertyId: string): Promise<ListingExtras | null> {
  const hit = cache.get(propertyId);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.v;

  const property = await prisma.property.findUnique({
    where: { id: propertyId },
    select: {
      mlsListings: { orderBy: { updatedAt: "desc" }, take: 1, select: { mlsNumber: true, rawJson: true, agent: { select: { fullName: true, phone: true, email: true } } } },
    },
  });
  if (!property) return null;
  const listing = property.mlsListings[0];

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

  const v: ListingExtras = { agents, ...(mlsError ? { mlsError } : {}) };
  cache.set(propertyId, { at: Date.now(), v });
  return v;
}
