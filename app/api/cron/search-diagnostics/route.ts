import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { loadCandidates, loadRowsByIds } from "@/lib/search/load";
import { fetchComps } from "@/lib/search/load-comps";
import { buildCompIndex } from "@/lib/search/comps";
import { fetchBuys } from "@/lib/search/load-investor-buys";
import { runSearch } from "@/lib/search/run-search";
import { DEFAULT_SEARCH } from "@/lib/search/cached-search";

// Read-only timing of each step behind a Deal Search load, run cold (no caches), for finding what's slow.
// CRON_SECRET-protected; triggered by the "Deal Search diagnostics" workflow, which prints the result.
export const maxDuration = 300;
export const dynamic = "force-dynamic";

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  return given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

async function timed<T>(fn: () => Promise<T>): Promise<{ ms: number; value: T }> {
  const t = performance.now();
  const value = await fn();
  return { ms: Math.round(performance.now() - t), value };
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const out: Record<string, unknown> = {};
  const step = async <T>(name: string, fn: () => Promise<T>, describe: (v: T) => unknown = () => undefined) => {
    try {
      const { ms, value } = await timed(fn);
      out[name] = { ms, ...((describe(value) as object) ?? {}) };
      return value;
    } catch (e) {
      out[name] = { error: e instanceof Error ? e.message.slice(0, 300) : String(e) };
      return null;
    }
  };

  await step("tables", () =>
    prisma.$queryRaw<{ name: string; rows: number; mb: number }[]>`
      SELECT c.relname::text AS name, c.reltuples::bigint::int AS rows, round(pg_total_relation_size(c.oid) / 1048576.0)::int AS mb
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind IN ('r', 'm') AND c.relname IN ('Property', 'MlsListing', 'PropertyOwner', 'MlsAgent', 'ListingStatusEvent', 'search_candidates', 'search_comps', 'search_investor_buys')
      ORDER BY 3 DESC`, (v) => ({ list: v }));

  // Steps one at a time so each number is its own cost.
  const cands = await step("1_loadCandidates_default", () => loadCandidates(DEFAULT_SEARCH.filters), (v) => ({ rows: v.length }));
  const comps = await step("2_fetchComps_sql", () => fetchComps(), (v) => ({ rows: v.length }));
  if (comps) await step("3_buildCompIndex_js", async () => buildCompIndex(comps), () => ({}));
  await step("4_fetchInvestorBuys_sql", () => fetchBuys(), (v) => ({ rows: v.length }));
  if (cands) await step("5_loadRowsByIds_100", () => loadRowsByIds(cands.slice(0, 100).map((c) => c.id)), (v) => ({ rows: v.length }));
  await step("6_runSearch_default_total", () => runSearch(DEFAULT_SEARCH), (v) => ({ total: v.total, pins: v.pins.length, kb: Math.round(JSON.stringify(v).length / 1024) }));

  // Where the candidate scan spends its time: the per-property latest-listing join alone.
  await step("7_explain_latest_listing_join", async () => {
    const plan = await prisma.$queryRawUnsafe<{ "QUERY PLAN": string }[]>(
      `EXPLAIN (ANALYZE, BUFFERS) SELECT count(*) FROM "Property" p LEFT JOIN LATERAL (SELECT "rawJson" FROM "MlsListing" WHERE "propertyId" = p.id ORDER BY "updatedAt" DESC LIMIT 1) l ON true`,
    );
    return plan.map((r) => r["QUERY PLAN"]);
  }, (v) => ({ plan: v.slice(0, 14) }));

  console.log("[search-diagnostics]", JSON.stringify(out));
  return NextResponse.json(out);
}
