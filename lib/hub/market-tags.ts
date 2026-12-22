/** "Phoenix, Mesa AZ, AZ" → ["phoenix", "mesa", "az"]: the city and state tags the Buyers board filters on. */
export function marketTags(markets: string): string[] {
  const out = new Set<string>();
  for (const raw of markets.split(/[,;/&\n]|\band\b/i)) {
    let p = raw.replace(/[^A-Za-z .'-]/g, " ").replace(/\s+/g, " ").trim();
    if (!p) continue;
    if (/^[A-Za-z]{2}$/.test(p)) {
      out.add(p.toLowerCase());
      continue;
    }
    const st = p.match(/\s([A-Za-z]{2})$/);
    if (st) {
      out.add(st[1].toLowerCase());
      p = p.slice(0, -3).trim();
    }
    if (p.length >= 2 && p.length <= 40) out.add(p.toLowerCase());
  }
  return [...out].slice(0, 12);
}
