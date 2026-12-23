// E-Sign's Documents / Templates tabs and the New agreement button, in a row under the admin header.
import Link from "next/link";
import { Plus } from "lucide-react";
import { SubTabs } from "../../hub-nav";
import { btnPrimary } from "../../_ui/look";

export function ESignHeader({ activeTab }: { activeTab: "agreements" | "templates" }) {
  const TABS = [
    { key: "agreements", label: "Documents", href: "/admin/agreements" },
    { key: "templates", label: "Templates", href: "/admin/agreements?tab=templates" },
  ];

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
