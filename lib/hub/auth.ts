import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

/**
 * Sign-in for the hub screens copied from the THC admin, on Highlander's own session (lib/session.ts).
 * Admins get in; callers are sent to the Dialer (the only page they see); anyone signed out goes to login.
 */
export async function requireHubAdmin(): Promise<{ userId: string; name: string }> {
  const session = await getSessionUser();
  if (!session) redirect("/admin/login");
  if (session.role !== "admin") redirect("/admin/dialer");
  const user = await prisma.adminUser.findUnique({ where: { id: session.userId }, select: { name: true } }).catch(() => null);
  return { userId: session.userId, name: user?.name || "Admin" };
}

/** The signed-in user's id (THC's viewerId), or "" when signed out. */
export async function viewerId(): Promise<string> {
  return (await getSessionUser())?.userId ?? "";
}
