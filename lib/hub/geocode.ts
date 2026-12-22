import type { StoredPoint } from "./map-point";

/** Identifies this site to geocoders. Nominatim requires a contact in the User-Agent. */
export const GEOCODE_USER_AGENT = "HighlanderREI/1.0 (https://highlanderrei.com)";

const NOMINATIM_GAP_MS = 1100;
let lastNominatim = 0;

export function geocodeKey(loc: { street: string; city: string; state: string; zip: string }) {
  const street = loc.street.trim();
  const city = loc.city.trim();
  const state = loc.state.trim().toUpperCase();
  const zip = loc.zip.trim();
  if (!street || !city || !/^[A-Z]{2}$/.test(state)) return null;
  return [street, city, state, zip].filter(Boolean).join(", ").replace(/\s+/g, " ").toLowerCase();
}

export function censusUrl(address: string) {
  const q = new URLSearchParams({ address, benchmark: "Public_AR_Current", format: "json" });
  return `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?${q}`;
}

export function parseCensus(body: unknown): StoredPoint | null {
  const matches = (body as { result?: { addressMatches?: { coordinates?: { x?: unknown; y?: unknown } }[] } } | null)?.result?.addressMatches;
  const c = matches?.[0]?.coordinates;
  const lng = Number(c?.x);
  const lat = Number(c?.y);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

export function nominatimUrl(address: string) {
  const q = new URLSearchParams({ q: address, format: "jsonv2", limit: "1", countrycodes: "us" });
  return `https://nominatim.openstreetmap.org/search?${q}`;
}

export function parseNominatim(body: unknown): StoredPoint | null {
  const row = Array.isArray(body) ? (body[0] as { lat?: unknown; lon?: unknown } | undefined) : undefined;
  const lat = Number(row?.lat);
  const lng = Number(row?.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

async function nominatim(address: string, fetchImpl: typeof fetch): Promise<StoredPoint | null> {
  const wait = NOMINATIM_GAP_MS - (Date.now() - lastNominatim);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastNominatim = Date.now();
  const res = await fetchImpl(nominatimUrl(address), {
    headers: { Accept: "application/json", "User-Agent": GEOCODE_USER_AGENT },
  });
  if (!res.ok) return null;
  return parseNominatim(await res.json());
}

/**
 * One address to a rooftop. Census first (US, no key). Nominatim only if Census misses,
 * and never faster than one request a second. Returns null when neither can place it.
 */
export async function geocodeAddress(address: string, fetchImpl: typeof fetch = fetch): Promise<StoredPoint | null> {
  const trimmed = address.trim();
  if (trimmed.length < 8) return null;
  try {
    const census = await fetchImpl(censusUrl(trimmed), {
      headers: { Accept: "application/json", "User-Agent": GEOCODE_USER_AGENT },
    });
    if (census.ok) {
      const point = parseCensus(await census.json());
      if (point) return point;
    }
  } catch {
    // Census was unreachable. Try Nominatim once.
  }
  try {
    return await nominatim(trimmed, fetchImpl);
  } catch {
    return null;
  }
}
