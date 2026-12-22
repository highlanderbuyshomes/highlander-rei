// Steven's personal dealflow, entered by hand (look copied from THC's revenue page; its REsimpli data is not used).
import { ensureSchema, sql } from "./db";
import type { RevenueDeal } from "./revenue-totals";

export type DealInput = Omit<RevenueDeal, "id">;

export { totals } from "./revenue-totals";
export type { Period, RevenueDeal } from "./revenue-totals";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toDeal(r: Record<string, unknown>): RevenueDeal {
  return { id: r.id as string, date: r.date as string, address: r.address as string, amount: Number(r.amount), note: r.note as string };
}

/** Newest first. */
export async function listDeals(): Promise<RevenueDeal[]> {
  await ensureSchema();
  const rows = await sql`
    SELECT id, to_char(date, 'YYYY-MM-DD') AS date, address, amount, note
    FROM hub_revenue_deals ORDER BY date DESC, created_at DESC`;
  return rows.map(toDeal);
}

/** Form fields -> a valid deal, or null: real YYYY-MM-DD date, amount >= 0 with at most 2 decimals. */
export function parseDealInput(f: { date: string; address: string; amount: string; note: string }): DealInput | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f.date);
  if (!m) return null;
  const [y, mo, da] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const real = new Date(Date.UTC(y, mo - 1, da));
  if (real.getUTCFullYear() !== y || real.getUTCMonth() !== mo - 1 || real.getUTCDate() !== da) return null;
  const trimmed = f.amount.trim().replace(/^\$\s*/, "");
  // Commas only as valid thousands grouping (1,234 / 12,345.67) or not at all.
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(trimmed)) return null;
  const raw = trimmed.replace(/,/g, "");
  const amount = Number(raw);
  if (!Number.isFinite(amount) || amount >= 1e10) return null;
  return { date: f.date, address: f.address.trim(), amount, note: f.note.trim() };
}

export async function addDeal(d: DealInput) {
  await ensureSchema();
  const id = crypto.randomUUID();
  await sql`INSERT INTO hub_revenue_deals (id, date, address, amount, note) VALUES (${id}, ${d.date}, ${d.address}, ${d.amount}, ${d.note})`;
  return id;
}

export async function updateDeal(id: string, d: DealInput) {
  if (!UUID.test(id)) throw new Error("Invalid deal id");
  await ensureSchema();
  await sql`UPDATE hub_revenue_deals SET date = ${d.date}, address = ${d.address}, amount = ${d.amount}, note = ${d.note}, updated_at = now() WHERE id = ${id}`;
}

export async function deleteDeal(id: string) {
  if (!UUID.test(id)) throw new Error("Invalid deal id");
  await ensureSchema();
  await sql`DELETE FROM hub_revenue_deals WHERE id = ${id}`;
}
