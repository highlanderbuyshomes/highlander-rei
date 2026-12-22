import { neon } from "@neondatabase/serverless";

/**
 * Raw SQL on Highlander's own database (DATABASE_URL), for the admin screens copied from the THC admin.
 * Copied from THC's src/lib/db.ts, minus its run-time schema setup: every table used here is declared in
 * prisma/schema.prisma and created by the hub_admin migration.
 */
export const sql = neon(process.env.DATABASE_URL ?? "postgresql://unset:unset@localhost/unset");

/** Kept so copied call sites read unchanged; the tables come from the Prisma migration. */
export async function ensureSchema() {}

export async function kvGet<T>(key: string): Promise<T | null> {
  const rows = await sql`SELECT value FROM hub_kv WHERE key = ${key}`;
  return rows.length ? (rows[0].value as T) : null;
}

export async function kvSet(key: string, value: unknown) {
  await sql`
    INSERT INTO hub_kv (key, value, updated_at) VALUES (${key}, ${JSON.stringify(value)}, now())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
}
