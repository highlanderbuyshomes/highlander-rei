import { createSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/password";
import { redirect } from "next/navigation";
import { LoginView } from "./login-view";

async function login(formData: FormData) {
  "use server";
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  let user;
  try {
    user = await prisma.adminUser.findUnique({ where: { email } });
  } catch (err) {
    // A database outage must not read as "wrong password".
    console.error("[login] database error:", err);
    redirect("/admin/login?error=server");
  }
  const check = user ? verifyPassword(password, user.passwordHash) : { ok: false, needsRehash: false };

  if (check.ok && user) {
    if (check.needsRehash) {
      await prisma.adminUser.update({ where: { id: user.id }, data: { passwordHash: hashPassword(password) } }).catch(() => {});
    }
    await createSession(user.id, user.role);
    redirect(user.role === "admin" ? "/admin/dashboard" : "/admin/dialer");
  }
  redirect("/admin/login?error=1");
}

type Props = { searchParams: Promise<{ error?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const params = await searchParams;

  return <LoginView error={params.error} action={login} />;
}
