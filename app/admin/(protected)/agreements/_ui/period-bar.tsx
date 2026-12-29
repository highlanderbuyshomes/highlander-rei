// All time / Week / Month / Year, with ‹ › to step through them. Links only; the page reads ?period= and ?at=.
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PERIODS, type Period } from "@/lib/offers/period";
import { seg, segItem } from "../../_ui/look";

export function PeriodBar({ period, label, prev, next, href }: { period: Period; label?: string; prev?: string; next?: string; href: (over: { period?: Period; at?: string }) => string }) {
  return (
    <div className="flex items-center gap-2">
      <div className={seg} role="group" aria-label="Period">
        {PERIODS.map((p) => (
          <Link key={p.key} href={href({ period: p.key, at: "" })} className={segItem(p.key === period)} aria-current={p.key === period ? "true" : undefined}>
            {p.label}
          </Link>
        ))}
      </div>
      {period !== "all" && label && (
        <div className="inline-flex h-9 items-center rounded-lg border border-line bg-white">
          <Link href={href({ at: prev })} aria-label="Previous" className="grid h-full w-8 place-items-center text-muted hover:text-ink">
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <span className="min-w-[118px] px-1 text-center text-sm font-medium tabular-nums text-ink">{label}</span>
          <Link href={href({ at: next })} aria-label="Next" className="grid h-full w-8 place-items-center text-muted hover:text-ink">
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      )}
    </div>
  );
}
