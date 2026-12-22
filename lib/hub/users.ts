import { prisma } from "@/lib/prisma";

/**
 * The team, for assigning tasks and showing who did what. THC kept its own login table (app_users) here;
 * Highlander already has accounts (AdminUser, managed in Settings), so this reads those. Sign-in and
 * passwords stay in lib/session.ts and app/admin/login.
 */
export type AppUser = {
  id: string;
  email: string;
  name: string;
  first: string;
  role: "admin" | "caller";
};

function toUser(u: { id: string; email: string; name: string; role: string }): AppUser {
  return { id: u.id, email: u.email, name: u.name, first: u.name.trim().split(/\s+/)[0] ?? "", role: u.role === "admin" ? "admin" : "caller" };
}

const FIELDS = { id: true, email: true, name: true, role: true } as const;

/** One account by id or email. */
export async function getUser(idOrEmail: string): Promise<AppUser | null> {
  const key = idOrEmail.trim();
  const u = await prisma.adminUser.findFirst({ where: { OR: [{ id: key }, { email: key.toLowerCase() }] }, select: FIELDS });
  return u ? toUser(u) : null;
}

/** Everyone who can sign in, admins first. */
export async function listTeam(): Promise<AppUser[]> {
  const rows = await prisma.adminUser.findMany({ select: FIELDS, orderBy: [{ role: "asc" }, { name: "asc" }] });
  return rows.map(toUser);
}
