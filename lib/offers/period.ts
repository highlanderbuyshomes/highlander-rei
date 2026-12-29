/**
 * Week / month / year windows for E-Sign's Dashboard and Offer History, in Arizona time (no daylight saving,
 * UTC-7). Weeks start Monday. `at` is any day inside the window, as YYYY-MM-DD.
 */
export type Period = "all" | "week" | "month" | "year";
export const PERIODS: { key: Period; label: string }[] = [
  { key: "all", label: "All time" },
  { key: "week", label: "Week" },
  { key: "month", label: "Month" },
  { key: "year", label: "Year" },
];

const AZ = 7 * 3_600_000;
const DAY = 86_400_000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const isPeriod = (v: unknown): v is Period => v === "all" || v === "week" || v === "month" || v === "year";

/** A date's Arizona calendar day as a UTC-midnight Date (so getUTC* reads the Arizona day). */
const azDay = (d: Date) => {
  const a = new Date(d.getTime() - AZ);
  return new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate()));
};
const ymd = (d: Date) => d.toISOString().slice(0, 10);

/** Parses `at`, falling back to today in Arizona. */
export function anchorOf(at: string | undefined, now: Date): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(at ?? "");
  if (m) {
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (!Number.isNaN(d.getTime())) return d;
  }
  return azDay(now);
}

/** The window [start, end) as real instants, plus its label and the anchors for the windows either side. */
export function windowOf(period: Period, anchor: Date): { start: Date; end: Date; label: string; prev: string; next: string } | null {
  if (period === "all") return null;
  let s: Date;
  let e: Date;
  let label: string;
  const y = anchor.getUTCFullYear();
  const mo = anchor.getUTCMonth();
  if (period === "week") {
    const dow = (anchor.getUTCDay() + 6) % 7; // Monday = 0
    s = new Date(anchor.getTime() - dow * DAY);
    e = new Date(s.getTime() + 7 * DAY);
    const last = new Date(e.getTime() - DAY);
    const sameMonth = s.getUTCMonth() === last.getUTCMonth();
    label = `${MONTHS[s.getUTCMonth()]} ${s.getUTCDate()} – ${sameMonth ? "" : `${MONTHS[last.getUTCMonth()]} `}${last.getUTCDate()}, ${last.getUTCFullYear()}`;
  } else if (period === "month") {
    s = new Date(Date.UTC(y, mo, 1));
    e = new Date(Date.UTC(y, mo + 1, 1));
    label = `${MONTHS[mo]} ${y}`;
  } else {
    s = new Date(Date.UTC(y, 0, 1));
    e = new Date(Date.UTC(y + 1, 0, 1));
    label = String(y);
  }
  const prev = period === "week" ? new Date(s.getTime() - 7 * DAY) : period === "month" ? new Date(Date.UTC(y, mo - 1, 1)) : new Date(Date.UTC(y - 1, 0, 1));
  return { start: new Date(s.getTime() + AZ), end: new Date(e.getTime() + AZ), label, prev: ymd(prev), next: ymd(e) };
}

export const inWindow = (d: Date, w: { start: Date; end: Date } | null) => !w || (d >= w.start && d < w.end);
