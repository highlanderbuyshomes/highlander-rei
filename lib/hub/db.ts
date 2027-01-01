import { neon } from "@neondatabase/serverless";

/**
 * Raw SQL on Highlander's own database (DATABASE_URL), for the admin screens copied from the THC admin.
 * Copied from THC's src/lib/db.ts, minus its run-time schema setup: every table used here is declared in
 * prisma/schema.prisma and created by the hub_admin migration.
 */
export const sql = neon(process.env.DATABASE_URL ?? "postgresql://unset:unset@localhost/unset");

/** Kept so copied call sites read unchanged; the tables come from the Prisma migration. */
export async function ensureSchema() {}

let lineCols: Promise<void> | null = null;

/**
 * Adds `line` on conversation rows if this database hasn't had the 20261231 migration yet.
 * Safe to call on every inbound write: ADD COLUMN IF NOT EXISTS is a no-op once it exists.
 */
export function ensureLineColumns() {
  if (!lineCols) {
    lineCols = (async () => {
      await sql`ALTER TABLE hub_buyer_replies ADD COLUMN IF NOT EXISTS line TEXT`;
      await sql`ALTER TABLE hub_buyer_calls ADD COLUMN IF NOT EXISTS line TEXT`;
    })().catch((e) => {
      lineCols = null;
      throw e;
    });
  }
  return lineCols;
}

export async function kvGet<T>(key: string): Promise<T | null> {
  const rows = await sql`SELECT value FROM hub_kv WHERE key = ${key}`;
  return rows.length ? (rows[0].value as T) : null;
}

export async function kvSet(key: string, value: unknown) {
  await sql`
    INSERT INTO hub_kv (key, value, updated_at) VALUES (${key}, ${JSON.stringify(value)}, now())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
}

/** True the first time a key is claimed, false every time after (e.g. one alert per Telnyx message id). */
export async function claimOnce(key: string): Promise<boolean> {
  const rows = await sql`
    INSERT INTO hub_kv (key, value, updated_at) VALUES (${key}, 'true', now())
    ON CONFLICT (key) DO NOTHING RETURNING key`;
  return rows.length > 0;
}

/** Several hub_kv rows in one round trip (missing keys are left out). */
export async function kvGetMany<T>(keys: string[]): Promise<Record<string, T>> {
  if (!keys.length) return {};
  const rows = await sql`SELECT key, value FROM hub_kv WHERE key = ANY(${keys})`;
  return Object.fromEntries(rows.map((r) => [r.key as string, r.value as T]));
}

/** Several hub_kv rows written in one statement. */
export async function kvSetMany(entries: Record<string, unknown>) {
  const keys = Object.keys(entries);
  if (!keys.length) return;
  const values = keys.map((k) => JSON.stringify(entries[k]));
  await sql`
    INSERT INTO hub_kv (key, value, updated_at)
    SELECT k, v::jsonb, now() FROM unnest(${keys}::text[], ${values}::text[]) AS t(k, v)
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
}
