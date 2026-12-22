import Link from "next/link";
import { AdminNav } from "../hub-nav";

const TABS = [
  { key: "email", href: "/admin/marketing", label: "Cold emails" },
  { key: "signups", href: "/admin/marketing?tab=signups", label: "Website signups" },
] as const;

/** Marketing carries Steven's own name and brokerage, not Highlander's. Text only (no eXp logo file). */
export function MarketingShell({ tab, children }: { tab: (typeof TABS)[number]["key"]; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas">
      <header className="bg-ink text-white">
        <div className="mx-auto flex max-w-[1400px] items-center gap-3 px-4 py-3 sm:px-6">
          <AdminNav active="marketing" compact />
          <div className="ml-auto flex min-w-0 items-baseline gap-2 sm:ml-2 sm:border-l sm:border-white/15 sm:pl-4">
            <span className="truncate text-sm font-semibold tracking-tight sm:text-base">Steven Culebro</span>
            <span className="shrink-0 text-xs font-medium uppercase tracking-[0.14em] text-white/60">eXp Realty</span>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1400px] space-y-4 px-4 py-5 sm:px-6">
        <nav className="flex w-fit rounded-lg border border-line bg-white p-0.5 text-sm shadow-sm" aria-label="Marketing sections">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={t.href}
              aria-current={t.key === tab ? "page" : undefined}
              className={`rounded-md px-3 py-1.5 font-medium transition-colors ${t.key === tab ? "bg-ink text-white" : "text-muted hover:text-ink"}`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        {children}
      </main>
    </div>
  );
}
