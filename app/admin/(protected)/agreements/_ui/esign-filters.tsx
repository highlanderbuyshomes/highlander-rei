"use client";

// THC E-Sign's filter bar: search + Status (Waiting / Signed / Cancelled / All with counts) + Sent within.
// Highlander filters on the server, so each choice goes into the URL (?status=&sent=&q=&type=).
import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CalendarDays, FileText, ListFilter, LoaderCircle, Search } from "lucide-react";
import type { ESignRange, ESignTab } from "@/lib/esign-status";
import { filterHref, type ESignCounts, type ESignFilterState } from "./filters";
import { Dropdown } from "./dropdown";
import { card, TYPE_LABELS } from "./look";

export function ESignFilters({ filters, counts }: { filters: ESignFilterState; counts: ESignCounts }) {
  const router = useRouter();
  const path = usePathname();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(filters.q);
  const [seenQ, setSeenQ] = useState(filters.q);
  // "Clear filters" empties the URL's search; empty the box with it.
  if (filters.q !== seenQ) {
    setSeenQ(filters.q);
    if (!filters.q) setQ("");
  }

  const go = (next: Partial<ESignFilterState>) => start(() => router.replace(filterHref(path, { ...filters, q, ...next }), { scroll: false }));

  // Search as you type, a beat after the last key.
  useEffect(() => {
    if (q === filters.q) return;
    const t = setTimeout(() => go({ q }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className={`${card} flex flex-col gap-2 p-2 sm:flex-row sm:items-center`}>
      <div className="relative min-w-0 flex-1">
        {pending ? (
          <LoaderCircle className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 animate-spin text-muted" strokeWidth={1.75} />
        ) : (
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" strokeWidth={1.75} />
        )}
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && go({ q })}
          placeholder="Search address or seller"
          aria-label="Search agreements"
          className="h-9 w-full rounded-lg bg-canvas/70 pr-3 pl-9 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:bg-white focus:ring-2 focus:ring-navy/15"
        />
      </div>
      <div className="grid min-w-0 grid-cols-2 gap-2 sm:flex">
        <Dropdown
          variant="filter"
          label="Status"
          value={filters.tab}
          onChange={(v) => go({ tab: v as ESignTab })}
          icon={<ListFilter className="h-3.5 w-3.5 shrink-0 text-muted" strokeWidth={2} />}
          options={[
            { value: "waiting", label: "Waiting", count: counts.waiting },
            { value: "signed", label: "Signed", count: counts.signed },
            { value: "cancelled", label: "Cancelled", count: counts.cancelled },
            { value: "all", label: "All", count: counts.all },
          ]}
        />
        <Dropdown
          variant="filter"
          label="Sent"
          value={filters.range}
          onChange={(v) => go({ range: v as ESignRange })}
          icon={<CalendarDays className="h-3.5 w-3.5 shrink-0 text-muted" strokeWidth={2} />}
          options={[
            { value: "7", label: "Last 7 days" },
            { value: "30", label: "Last 30 days" },
            { value: "90", label: "Last 90 days" },
            { value: "all", label: "Any time" },
          ]}
        />
        <Dropdown
          variant="filter"
          align="right"
          className="col-span-2"
          label="Agreement type"
          value={filters.type}
          onChange={(v) => go({ type: v })}
          icon={<FileText className="h-3.5 w-3.5 shrink-0 text-muted" strokeWidth={2} />}
          options={[{ value: "", label: "All types" }, ...Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }))]}
        />
      </div>
    </div>
  );
}

export function ClearFilters() {
  const router = useRouter();
  const path = usePathname();
  return (
    <button type="button" onClick={() => router.replace(path, { scroll: false })} className="ml-auto text-xs font-medium text-muted transition hover:text-ink">
      Clear filters
    </button>
  );
}
