const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;

export function duration(ms: number) {
  if (ms < HOUR) return `${Math.max(1, Math.round(ms / MIN))}m`;
  if (ms < DAY) return `${Math.round(ms / HOUR)}h`;
  return `${Math.round(ms / DAY)}d`;
}

export function ago(t: number, now = Date.now()) {
  return `${duration(now - t)} ago`;
}

export function phone(p: string) {
  const d = p.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : p;
}

export function initials(name: string) {
  return name.split(/\s+/).map((s) => s[0]).join("").slice(0, 2).toUpperCase();
}

/** Today's date in Phoenix as YYYY-MM-DD (THC's office clock; Highlander keeps it). */
export function todayAZ() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Phoenix" });
}

export function clock() {
  return { now: Date.now(), today: todayAZ() };
}
