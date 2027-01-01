import type { Metadata } from "next";
import { deleteSession, getSessionUser } from "@/lib/session";
import { redirect } from "next/navigation";
import { LayoutHeader } from "./AdminNav";
import { AdminShell, ShellHeader } from "./hub-nav";
import RegisterSW from "./_ui/RegisterSW";

export const metadata: Metadata = { title: "Highlander REI — Admin" };

async function logout() {
  "use server";
  await deleteSession();
  redirect("/admin/login");
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSessionUser();
  // Callers (VAs) only get the Dialer link (nav-items.tsx navItemsFor) — everything
  // else here is admin-only and would just bounce them back to login if they clicked it.
  const role = session?.role;

  return (
    <AdminShell role={role}>
      {role === "admin" && <RegisterSW />}
      <ShellHeader>
        <LayoutHeader role={role} logoutAction={logout} />
      </ShellHeader>
      <div className="admin-content-wrap">{children}</div>
    </AdminShell>
  );
}
