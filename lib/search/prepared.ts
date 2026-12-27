import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { candidateBaseSql } from "./load";
import { compsBaseSql } from "./load-comps";
import { buysBaseSql } from "./load-investor-buys";

/**
 * Deal Search's prepared views. The heavy part of every search (reading the raw MLS JSON for 200k+
 * properties, regex over remarks, the comps and investor-buy joins) is done once per MLS sync into
 * materialized views, so a search is a plain indexed read. Each view is tagged with a hash of the SQL that
 * built it: a view built from older code is ignored (searches run the SQL inline) until the next refresh
 * rebuilds it. Refreshed by /api/cron/search-prepare after each sync.
 */
export const PREPARED = { candidates: "search_candidates", comps: "search_comps", buys: "search_investor_buys" } as const;
export type PreparedName = keyof typeof PREPARED;
const NAMES = Object.keys(PREPARED) as PreparedName[];
const EXTRA_INDEX: Record<PreparedName, string[]> = { candidates: ["status", "city"], comps: ["closed"], buys: ["closed"] };

/** A bound value as a SQL literal. Only our own constants reach here (regexes, numbers), never user input. */
function literal(v: unknown): string {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") {
    if (!Number.isFinite(v)) throw new Error("Non-finite number in a prepared view");
    return String(v);
  }
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (v instanceof Date) return `'${v.toISOString()}'::timestamptz`;
  if (typeof v === "string") return `'${v.replace(/'/g, "''")}'`;
  throw new Error(`Unsupported value in a prepared view: ${typeof v}`);
}

/** A Prisma.Sql with its values inlined: CREATE MATERIALIZED VIEW takes no bind parameters. */
export function inlineSql(q: Prisma.Sql): string {
  return q.strings.reduce((out, s, i) => out + s + (i < q.values.length ? literal(q.values[i]) : ""), "");
}

type Defs = Record<PreparedName, { sql: string; version: string }>;
let defs: Defs | null = null;
function definitions(): Defs {
  if (!defs) {
    const sql: Record<PreparedName, string> = { candidates: inlineSql(candidateBaseSql()), comps: inlineSql(compsBaseSql()), buys: inlineSql(buysBaseSql(null)) };
    const of = (n: PreparedName) => ({ sql: sql[n], version: createHash("sha1").update(sql[n]).digest("hex").slice(0, 16) });
    defs = { candidates: of("candidates"), comps: of("comps"), buys: of("buys") };
  }
  return defs;
}

type ViewState = { name: string; version: string | null; populated: boolean };
async function viewStates(): Promise<Map<string, ViewState>> {
  const rows = await prisma.$queryRaw<ViewState[]>`
    SELECT m.matviewname::text AS name, obj_description(format('%I.%I', m.schemaname, m.matviewname)::regclass, 'pg_class') AS version, m.ispopulated AS populated
    FROM pg_matviews m WHERE m.schemaname = current_schema() AND m.matviewname IN (${Prisma.join(Object.values(PREPARED))})`;
  return new Map(rows.map((r) => [r.name, r]));
}

const READY_TTL_MS = 2 * 60_000;
let ready: { at: number; ok: Set<PreparedName> } | null = null;

/** Whether the view exists, is filled, and was built from the current SQL (checked every 2 minutes). */
export async function preparedReady(name: PreparedName): Promise<boolean> {
  if (!ready || Date.now() - ready.at > READY_TTL_MS) {
    const d = definitions();
    const states = await viewStates().catch(() => new Map<string, ViewState>());
    const ok = new Set(NAMES.filter((n) => {
      const s = states.get(PREPARED[n]);
      return !!s?.populated && s.version === d[n].version;
    }));
    ready = { at: Date.now(), ok };
  }
  return ready.ok.has(name);
}

const DB_CAP_BYTES = Number(process.env.DB_SIZE_CAP_MB || 512) * 1024 * 1024;
// Building a view adds its size; don't start one past this share of the plan's storage cap.
const BUILD_MAX_SHARE = 0.8;

export type RefreshReport = Record<PreparedName, { action: "created" | "refreshed" | "skipped"; ms: number; mb?: number; rows?: number; error?: string }> & { databaseMb?: number; capMb?: number };

/** Builds any missing or outdated view and refreshes the rest (without blocking searches). */
export async function refreshPrepared(): Promise<RefreshReport> {
  const report = {} as RefreshReport;
  // Two refreshes of one view at once just queue on Postgres's lock; no app-level lock needed.
  try {
    const d = definitions();
    const states = await viewStates();
    for (const n of NAMES) {
      const view = PREPARED[n];
      const t = Date.now();
      const s = states.get(view);
      try {
        if (s?.populated && s.version === d[n].version) {
          await prisma.$executeRawUnsafe(`REFRESH MATERIALIZED VIEW CONCURRENTLY ${view}`);
          report[n] = { action: "refreshed", ms: Date.now() - t };
        } else {
          const [{ bytes }] = await prisma.$queryRaw<{ bytes: bigint }[]>`SELECT pg_database_size(current_database()) AS bytes`;
          report.databaseMb = Math.round(Number(bytes) / 1048576);
          report.capMb = Math.round(DB_CAP_BYTES / 1048576);
          if (Number(bytes) > DB_CAP_BYTES * BUILD_MAX_SHARE) {
            report[n] = { action: "skipped", ms: 0, error: `database is ${report.databaseMb} MB of the ${report.capMb} MB cap; not adding a view` };
            continue;
          }
          await prisma.$executeRawUnsafe(`DROP MATERIALIZED VIEW IF EXISTS ${view}`);
          await prisma.$executeRawUnsafe(`CREATE MATERIALIZED VIEW ${view} AS ${d[n].sql}`);
          await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX ${view}_id ON ${view} (id)`);
          for (const col of EXTRA_INDEX[n]) await prisma.$executeRawUnsafe(`CREATE INDEX ${view}_${col} ON ${view} (${col})`);
          await prisma.$executeRawUnsafe(`COMMENT ON MATERIALIZED VIEW ${view} IS '${d[n].version}'`);
          report[n] = { action: "created", ms: Date.now() - t };
        }
        const [size] = await prisma.$queryRawUnsafe<{ mb: number; rows: number }[]>(
          `SELECT round(pg_total_relation_size('${view}') / 1048576.0)::int AS mb, (SELECT count(*) FROM ${view})::int AS rows`,
        );
        Object.assign(report[n], size);
      } catch (e) {
        report[n] = { action: s ? "refreshed" : "created", ms: Date.now() - t, error: e instanceof Error ? e.message.slice(0, 300) : String(e) };
      }
    }
  } finally {
    ready = null;
  }
  return report;
}
