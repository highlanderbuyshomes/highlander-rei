// The heading on each E-Sign page. E-Sign's pages (Dashboard, Generate Offer, Offer History) are
// separate pages reached from the left menu, not tabs.
import type { ReactNode } from "react";

export type ESignTab = "dashboard" | "generate" | "history";

export const ESIGN_PAGES: { key: ESignTab; label: string; href: string }[] = [
  { key: "dashboard", label: "Dashboard", href: "/admin/agreements/dashboard" },
  { key: "generate", label: "Generate Offer", href: "/admin/agreements/generate" },
  { key: "history", label: "Offer History", href: "/admin/agreements/history" },
];

/** Which E-Sign page a path is. */
export function esignPageFor(path: string): ESignTab {
  if (path.startsWith("/admin/agreements/dashboard")) return "dashboard";
  if (path.startsWith("/admin/agreements/generate")) return "generate";
  if (path.startsWith("/admin/agreements/new")) return "generate";
  if (path === "/admin/agreements") return "dashboard";
  // An agreement's own page is an offer in Offer History.
  return "history";
}

export function ESignHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="border-b border-line bg-white">
      <div className="mx-auto flex w-full max-w-[1400px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
        <div className="min-w-0">
          <h1 className="text-lg font-semibold text-ink">{title}</h1>
          {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}
