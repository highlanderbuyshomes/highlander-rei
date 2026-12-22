// E-Sign page heading with Documents / Templates tabs and the New agreement button.
import Link from "next/link";
import { Plus } from "lucide-react";
import { primaryBtn } from "./look";

export function ESignHeader({ activeTab }: { activeTab: "agreements" | "templates" }) {
  const TABS: { key: "agreements" | "templates"; label: string; href: string }[] = [
    { key: "agreements", label: "Documents", href: "/admin/agreements" },
    { key: "templates", label: "Templates", href: "/admin/agreements?tab=templates" },
  ];

  return (
    <div className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-[1100px] flex-wrap items-end gap-x-6 gap-y-3 px-4 pt-5 sm:px-6">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-tight text-ink">E-Sign</h1>
          <nav className="-mb-px mt-3 flex gap-1" aria-label="E-Sign sections">
            {TABS.map(({ key, label, href }) => {
              const on = activeTab === key;
              return (
                <Link
                  key={key}
                  href={href}
                  aria-current={on ? "page" : undefined}
                  className={`border-b-2 px-3 pb-2.5 text-sm transition-colors ${on ? "border-navy font-semibold text-navy" : "border-transparent text-muted hover:text-ink"}`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>
        <Link href="/admin/agreements/new" className={`${primaryBtn} mb-3 h-9`}>
          <Plus className="h-4 w-4" strokeWidth={2} />
          New agreement
        </Link>
      </div>
    </div>
  );
}
