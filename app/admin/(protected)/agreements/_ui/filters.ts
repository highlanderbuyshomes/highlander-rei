// URL state for the E-Sign filter bar (?status=&sent=&q=&type=&page=). Not a client module: the server list uses it too.
import type { ESignRange, ESignTab } from "@/lib/esign-status";

export type ESignFilterState = { tab: ESignTab; range: ESignRange; q: string; type: string };
export type ESignCounts = Record<ESignTab, number>;

export function filterHref(path: string, f: ESignFilterState, page = 1) {
  const p = new URLSearchParams();
  if (f.tab !== "waiting") p.set("status", f.tab);
  if (f.range !== "all") p.set("sent", f.range);
  if (f.q.trim()) p.set("q", f.q.trim());
  if (f.type) p.set("type", f.type);
  if (page > 1) p.set("page", String(page));
  const s = p.toString();
  return s ? `${path}?${s}` : path;
}

export const isFiltered = (f: ESignFilterState) => f.tab !== "waiting" || f.range !== "all" || f.q.trim() !== "" || f.type !== "";
