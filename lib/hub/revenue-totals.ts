// Pure (no database) so the client view can import it.
export type RevenueDeal = { id: string; date: string /* YYYY-MM-DD */; address: string; amount: number; note: string };
export type Period = "month" | "quarter" | "year";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Totals per month / quarter / year, newest first. Works on the date string, never a Date, so no timezone shift. */
export function totals(deals: RevenueDeal[], period: Period): { key: string; label: string; total: number; count: number }[] {
  const by = new Map<string, { key: string; label: string; cents: number; count: number }>();
  for (const d of deals) {
    const y = d.date.slice(0, 4);
    const mo = Number(d.date.slice(5, 7));
    const q = Math.ceil(mo / 3);
    const [key, label] =
      period === "month" ? [`${y}-${String(mo).padStart(2, "0")}`, `${MONTHS[mo - 1]} ${y}`] : period === "quarter" ? [`${y}-Q${q}`, `Q${q} ${y}`] : [y, y];
    const g = by.get(key) ?? { key, label, cents: 0, count: 0 };
    g.cents += Math.round(d.amount * 100);
    g.count++;
    by.set(key, g);
  }
  return [...by.values()].sort((a, b) => b.key.localeCompare(a.key)).map((g) => ({ key: g.key, label: g.label, total: g.cents / 100, count: g.count }));
}
