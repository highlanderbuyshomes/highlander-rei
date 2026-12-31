import { cookies } from "next/headers";
import type { HomeBuyer } from "./store";

// Who is on a buyer's link from this phone: the buyer ("o") or someone they shared it with (a member id).
// One cookie per link, set when the person gives their phone and email.

export const visitorCookie = (token: string) => `hs_${token.replace(/[^A-Za-z0-9_-]/g, "")}`;

export async function visitorOf(token: string, b: HomeBuyer): Promise<"owner" | string | null> {
  const v = (await cookies()).get(visitorCookie(token))?.value;
  if (v === "o") return "owner";
  return v && (b.members ?? []).some((m) => m.id === v) ? v : null;
}

/** The saved/passed lists the person on this phone sees (the buyer's, or their own if they're a member). */
export async function stateFor(token: string, b: HomeBuyer): Promise<{ saved: string[]; passed: string[]; optedIn: boolean }> {
  const who = await visitorOf(token, b);
  const m = who && who !== "owner" ? b.members?.find((x) => x.id === who) : null;
  return m ? { saved: m.saved, passed: m.passed, optedIn: true } : { saved: b.saved, passed: b.passed, optedIn: who === "owner" };
}
