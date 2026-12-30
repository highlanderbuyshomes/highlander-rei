import { PageHeader, SubTabs } from "../hub-nav";
import { pageWide } from "../_ui/look";

const TABS = [
  { key: "email", href: "/admin/marketing", label: "Email Marketing" },
  { key: "signups", href: "/admin/marketing?tab=signups", label: "Website signups" },
  { key: "homes", href: "/admin/marketing?tab=homes", label: "Home alerts" },
] as const;

/** Marketing carries Steven's own name and brokerage, not Highlander's. Text only (no eXp logo file). */
export function MarketingShell({ tab, children }: { tab: (typeof TABS)[number]["key"]; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas">
      <PageHeader
        active="marketing"
        tools={
          <span className="flex min-w-0 items-baseline gap-1.5 text-sm">
            <span className="truncate font-medium text-ink">Steven Culebro</span>
            <span className="shrink-0 text-muted max-sm:hidden">· eXp Realty</span>
          </span>
        }
        tabs={<SubTabs label="Marketing sections" items={TABS.map((t) => ({ ...t, on: t.key === tab }))} />}
      />
      <main className={`${pageWide} space-y-4`}>{children}</main>
    </div>
  );
}
