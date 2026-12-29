// E-Sign's sections, each its own page: Dashboard, Generate Offer, Offer History and Documents. Templates live
// in Settings → Templates.
import Link from "next/link";
import { Plus } from "lucide-react";
import { SubTabs } from "../../hub-nav";
import { btnPrimary } from "../../_ui/look";

export type ESignTab = "dashboard" | "generate" | "history" | "documents";

const TABS: { key: ESignTab; label: string; href: string }[] = [
  { key: "dashboard", label: "Dashboard", href: "/admin/agreements/dashboard" },
  { key: "generate", label: "Generate Offer", href: "/admin/agreements/generate" },
  { key: "history", label: "Offer History", href: "/admin/agreements/history" },
  { key: "documents", label: "Documents", href: "/admin/agreements" },
];

export function ESignHeader({ activeTab }: { activeTab: ESignTab }) {
  return (
    <div className="border-b border-line bg-white">
      <SubTabs
        label="E-Sign sections"
        items={TABS.map((t) => ({ ...t, on: t.key === activeTab }))}
        right={
          <Link href="/admin/agreements/new" className={`${btnPrimary} my-1.5 h-8 px-3`}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            New agreement
          </Link>
        }
      />
    </div>
  );
}
