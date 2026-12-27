import { prisma } from "@/lib/prisma";

/**
 * Server-to-server calls into My Dialer (the coldcalldogs-io app behind /admin/dialer/app), which owns the
 * Telnyx numbers. Signs in as the Highlander user through its SSO endpoint (shared secret), the same way
 * /admin/dialer/launch does, and reuses that session for a while.
 */
const TOKEN_TTL_MS = 6 * 3600_000;
const tokens = new Map<string, { at: number; token: string }>();

export const myDialerConfigured = () => Boolean(process.env.COLD_CALL_DOGS_URL && process.env.INTEGRATION_SHARED_SECRET);
const base = () => process.env.COLD_CALL_DOGS_URL!.replace(/\/$/, "");

async function token(userId: string): Promise<string> {
  const hit = tokens.get(userId);
  if (hit && Date.now() - hit.at < TOKEN_TTL_MS) return hit.token;
  const user = await prisma.adminUser.findUnique({ where: { id: userId } });
  if (!user) throw new Error("User not found.");
  const res = await fetch(`${base()}/api/auth/sso`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.INTEGRATION_SHARED_SECRET}` },
    body: JSON.stringify({ email: user.email, name: user.name, role: user.role, forwardingPhone: user.forwardingPhone }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Couldn't sign in to My Dialer.");
  const { token } = (await res.json()) as { token: string };
  tokens.set(userId, { at: Date.now(), token });
  return token;
}

/** A My Dialer API call as this user. Non-2xx → { error } with My Dialer's message. */
export async function myDialer<T>(userId: string, path: string, init: { method?: string; body?: unknown } = {}): Promise<T | { error: string }> {
  const send = async (t: string) =>
    fetch(`${base()}${path}`, {
      method: init.method ?? "GET",
      headers: { "Content-Type": "application/json", Cookie: `ccd_session=${t}` },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  let res = await send(await token(userId));
  if (res.status === 401) {
    // Session expired on My Dialer's side: sign in again once.
    tokens.delete(userId);
    res = await send(await token(userId));
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) return { error: data.error || `My Dialer error ${res.status}` };
  return data;
}
