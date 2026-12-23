// The admin layout's frame (rail + white header) for a playground screen. Mirrors
// app/admin/(protected)/layout.tsx: pages with their own <PageHeader> skip the layout header.
import { LayoutHeader } from "@/app/admin/(protected)/AdminNav";
import { AdminShell, type AdminPage } from "@/app/admin/(protected)/hub-nav";
import { noop } from "../_fixtures/actions";

export function Shell({ active, title, ownHeader = false, children }: { active: AdminPage; title?: string; ownHeader?: boolean; children: React.ReactNode }) {
  return (
    <AdminShell role="admin" current={active}>
      {!ownHeader && <LayoutHeader role="admin" title={title} logoutAction={noop} />}
      <div className="admin-content-wrap">{children}</div>
    </AdminShell>
  );
}
