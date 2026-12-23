import { createSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/password";
import { redirect } from "next/navigation";
import { btnPrimary, btnSecondary, errBox, field, fieldLabel } from "../(protected)/_ui/look";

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
    redirect(user.role === "admin" ? "/admin/search" : "/admin/dialer");
  }
  redirect("/admin/login?error=1");
}

const ERRORS: Record<string, string> = {
  "1": "Incorrect email or password",
  server: "Can't reach the database right now. This isn't your password. Try again in a minute.",
  "google-denied": "That Google account isn't allowed. Sign in with acquisitions@highlanderrei.com.",
  "google-failed": "Google sign-in didn't complete. Try again.",
  "google-setup": "Google sign-in isn't set up yet. Use email and password below.",
};

type Props = { searchParams: Promise<{ error?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const params = await searchParams;

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-[380px] rounded-xl border border-line bg-white p-8 shadow-[0_1px_2px_rgba(17,17,16,0.04)]">
        <div className="mb-7 flex flex-col items-center text-center">
          <span aria-hidden className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-navy text-[15px] font-semibold tracking-tight text-white">
            H<span className="text-gold">.</span>
          </span>
          <div className="text-[17px] font-semibold tracking-tight text-ink">Highlander REI</div>
          <div className="mt-0.5 text-sm text-muted">Sign in to the admin</div>
        </div>

        {params.error && (
          <div className={`${errBox} mb-4 text-center`}>
            {ERRORS[params.error] ?? ERRORS["1"]}
          </div>
        )}

        <a href="/api/auth/google" className={`${btnPrimary} h-10 w-full gap-2.5`}>
          <span className="grid h-6 w-6 place-items-center rounded-full bg-white"><svg width="15" height="15" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg></span>
          Sign in with Google
        </a>

        <details className="mt-5">
          <summary className="cursor-pointer list-none text-center text-sm text-muted hover:text-ink">Use email and password instead</summary>
          <div className="mt-4">

        <form action={login} className="flex flex-col gap-3.5">
          <label className="block">
            <span className={fieldLabel}>Email</span>
            <input name="email" type="email" required placeholder="you@highlanderrei.com" className={`${field} h-10`} />
          </label>
          <label className="block">
            <span className={fieldLabel}>Password</span>
            <input name="password" type="password" required placeholder="Enter password" className={`${field} h-10`} />
          </label>
          <button type="submit" className={`${btnSecondary} mt-1 h-10 w-full`}>
            Sign in
          </button>
        </form>
          </div>
        </details>
      </div>
    </div>
  );
}
