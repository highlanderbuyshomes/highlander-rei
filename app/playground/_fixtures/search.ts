// Deal Search: a page of scored MLS-style listings around Phoenix (no map key needed for the list).
import type { DealCandidate, SearchResponse } from "@/lib/search/types";
import { people } from "./people";

const SPOTS: [number, number][] = [
  [33.5092, -112.0151], [33.3943, -111.7849], [33.4942, -111.9261], [33.4255, -111.94], [33.3062, -111.8413],
  [33.3528, -111.789], [33.5387, -112.186], [33.5806, -112.2374], [33.6292, -112.3679], [33.4353, -112.3496],
  [32.2226, -110.9747], [33.4356, -112.3496],
];

export function searchResults(): SearchResponse {
  const rows: DealCandidate[] = people("sellers", 12).map((p, i) => {
    const list = 215_000 + ((i * 41_000) % 330_000);
    const arv = Math.round(list * (1.28 + (i % 4) * 0.07));
    const sqft = 1150 + ((i * 233) % 1500);
    const priority = (["Target now", "High", "Watch", "Low"] as const)[i % 4];
    return {
      id: `l-${i + 1}`,
      mlsNumber: `66${String(81200 + i * 37)}`,
      status: i % 5 === 3 ? "Coming Soon" : "Active",
      listPrice: list,
      dom: 3 + ((i * 11) % 80),
      listDate: `2026-${String(9 + (i % 3)).padStart(2, "0")}-${String(3 + i).padStart(2, "0")}`,
      address: p.street,
      city: p.city,
      state: "AZ",
      zip: p.zip,
      subdivision: ["Arcadia Lite", "Dobson Ranch", "Val Vista Lakes", null][i % 4],
      dwellingType: i % 6 === 5 ? "Townhouse" : "Single Family - Detached",
      beds: 2 + (i % 3),
      baths: 1 + (i % 3) * 0.5 + 0.5,
      sqft,
      lotSqft: 5200 + i * 310,
      pool: i % 3 === 0,
      interiorLevels: 1 + (i % 2),
      yearBuilt: 1962 + ((i * 7) % 50),
      latitude: SPOTS[i][0],
      longitude: SPOTS[i][1],
      ownerName: null,
      estimatedEquityPct: 35 + (i % 5) * 9,
      remarks: i % 2 ? "Investor special. Needs TLC, sold as-is. Cash or hard money only." : "Charming home on a quiet street.",
      distressSignal: i % 2 === 1,
      motivatedSignal: i % 3 === 1,
      source: "playground",
      arv,
      arvSource: i % 4 === 3 ? "ZIP sold $/sqft" : "Sold comps",
      arvConfidence: (["High", "Medium", "Low", null] as const)[i % 4],
      arvCompCount: i % 4 === 3 ? null : 4 + (i % 5),
      arvRadiusMiles: i % 4 === 3 ? null : 0.5 + (i % 3) * 0.25,
      arvSameSubdivision: i % 2 === 0,
      arvCompBasis: i % 4 === 3 ? null : "Flip resales",
      arvRangePct: i % 4 === 3 ? null : 6 + (i % 4),
      conservativeArv: Math.round(arv * 0.97),
      asIsValue: Math.round(arv * 0.82),
      pctOfAsIs: Math.round((list / (arv * 0.82)) * 100),
      listToArvPct: Math.round((list / arv) * 100),
      rule70Price: Math.round(arv * 0.7 - 35_000),
      rule70Spread: Math.round(arv * 0.7 - 35_000 - list),
      pricePerSqft: Math.round(list / sqft),
      pocketPricePerSqft: Math.round((arv / sqft) * 0.9),
      ppsfDiscountPct: 8 + (i % 6) * 3,
      dealScore: 92 - i * 6,
      priority,
      reasons: ["Below 70% of ARV", "4 flip comps within 0.5 mi", "Distress language in remarks"].slice(0, 1 + (i % 3)),
    };
  });
  return {
    total: rows.length,
    rows,
    pins: rows.map((r) => ({ id: r.id, lat: r.latitude!, lng: r.longitude!, price: r.listPrice, status: r.status, target: r.priority === "Target now" })),
    targetCount: rows.filter((r) => r.priority === "Target now").length,
    compCount: 1840,
  };
}
