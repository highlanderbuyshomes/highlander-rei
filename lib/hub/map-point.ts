/** A rooftop coordinate. It stays on the server unless the visitor is a signed-up buyer. */
export type StoredPoint = { lat: number; lng: number };

/**
 * What the browser is allowed to receive.
 * `precise` is true only for a signed-up buyer, and then lat/lng is the rooftop.
 * Otherwise lat/lng is a neighborhood grid center (two decimal places) and `radiusM`
 * is a circle that covers the house. The circle is not centered on the house.
 */
export type PublicMapPoint = {
  lat: number;
  lng: number;
  precise: boolean;
  radiusM: number | null;
};

/** About 2.2 km. A published center is this grid, not the rooftop. */
const GRID = 0.02;
/**
 * Wide enough to contain the house whether it sits in its own cell or we nudged
 * the published center by one cell so it would not land on the rooftop.
 */
export const APPROX_RADIUS_M = 4000;

function snap(n: number) {
  const snapped = Math.round(n / GRID) * GRID;
  const clamped = Math.max(-180, Math.min(180, snapped));
  return Number(clamped.toFixed(2));
}

function round6(n: number) {
  return Number(n.toFixed(6));
}

/** Meters between two points. Accurate to a few meters at city scale. */
export function metersBetween(a: StoredPoint, b: StoredPoint) {
  const dLat = (a.lat - b.lat) * 111_320;
  const dLng = (a.lng - b.lng) * 111_320 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}

function valid(p: StoredPoint) {
  return Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;
}

/**
 * Browser-safe location for one stored rooftop.
 * Locked visitors get a grid center and a circle. Buyers get the rooftop.
 */
export function publicMapPoint(exact: StoredPoint, unlocked: boolean): PublicMapPoint {
  if (!valid(exact)) throw new Error("invalid coordinate");
  if (unlocked) return { lat: round6(exact.lat), lng: round6(exact.lng), precise: true, radiusM: null };
  const lat = snap(exact.lat);
  let lng = snap(exact.lng);
  // A house that lands on the grid center would publish its own coordinate. Step one cell east
  // (or west at the antimeridian) so the number in the payload is not the rooftop.
  if (metersBetween(exact, { lat, lng }) < 300) {
    const east = snap(lng + GRID);
    lng = Math.abs(east - lng) < 0.001 ? snap(lng - GRID) : east;
  }
  return { lat, lng, precise: false, radiusM: APPROX_RADIUS_M };
}
