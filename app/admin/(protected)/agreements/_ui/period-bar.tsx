// Date filter: a dropdown (All time / By week / By month / By year), plus ‹ › to step through the chosen period.
// Links only; the page reads ?period= and ?at=. Matches Offer History's filter bar.
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PERIODS, type Period } from "@/lib/offers/period";
import { FilterMenu } from "./filter-menu";

export function PeriodBar({ period, label, prev, next, href }: { period: Period; label?: string; prev?: string; next?: string; href: (over: { period?: Period; at?: string }) => string }) {
  return (
    <div className="flex items-center gap-2">
      <FilterMenu
        label="Date"
        icon="date"
        value={period}
        options={PERIODS.map((o) => ({ value: o.key, label: o.key === "all" ? "All time" : `By ${o.label.toLowerCase()}`, href: href({ period: o.key, at: "" }) }))}
      />
      {period !== "all" && label && (
        <div className="inline-flex h-9 items-center rounded-lg bg-canvas/70">
          <Link href={href({ at: prev })} aria-label="Previous" className="grid h-full w-8 place-items-center text-muted hover:text-ink">
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <span className="min-w-[110px] text-center text-sm font-medium tabular-nums text-ink">{label}</span>
          <Link href={href({ at: next })} aria-label="Next" className="grid h-full w-8 place-items-center text-muted hover:text-ink">
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      )}
    </div>
  );
}
