import { prisma } from "@/lib/prisma";
import { DEFAULT_API_URL, isResoConfigured } from "@/lib/integrations/reso";

type Media = { MediaURL?: unknown; MediaCategory?: unknown; Order?: unknown; MediaType?: unknown };

/** Photo URLs out of a RESO record's Media list, in listing order. */
export function photosFrom(record: unknown): string[] {
  const media = record && typeof record === "object" ? (record as { Media?: unknown }).Media : null;
  if (!Array.isArray(media)) return [];
  return (media as Media[])
    .filter((m) => typeof m.MediaURL === "string" && /^https:\/\//.test(m.MediaURL) && (m.MediaCategory == null || /photo/i.test(String(m.MediaCategory))) && !/video|pdf/i.test(String(m.MediaType ?? "")))
    .sort((a, b) => Number(a.Order ?? 0) - Number(b.Order ?? 0))
    .map((m) => m.MediaURL as string)
    .slice(0, 12);
}

/** A listing's photos: the stored MLS record first, else the RESO feed with Media expanded. Never throws. */
export async function listingPhotos(mlsNumber: string): Promise<string[]> {
  try {
    const row = await prisma.mlsListing.findUnique({ where: { mlsNumber }, select: { rawJson: true } });
    const stored = photosFrom(row?.rawJson);
    if (stored.length) return stored;
  } catch {}
  if (!isResoConfigured()) return [];
  try {
    const apiUrl = (process.env.RESO_API_URL || DEFAULT_API_URL).replace(/\/$/, "");
    const filter = encodeURIComponent(`ListingId eq '${mlsNumber.replace(/'/g, "''")}'`);
    const res = await fetch(`${apiUrl}/Property?$filter=${filter}&$top=1&$select=ListingId&$expand=Media`, {
      headers: { Authorization: `Bearer ${process.env.RESO_ACCESS_TOKEN}`, Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const body = (await res.json()) as { value?: unknown[] };
    return photosFrom(body.value?.[0]);
  } catch {
    return [];
  }
}
