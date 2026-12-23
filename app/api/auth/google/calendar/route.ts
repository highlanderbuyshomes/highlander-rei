import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { requireHubAdmin } from "@/lib/hub/auth";
import { isGoogleAuthConfigured, OAUTH_STATE_COOKIE } from "@/lib/google-auth";
import { APPOINTMENT_CALENDAR, CALENDAR_SCOPE } from "@/lib/hub/google-calendar";

/**
 * Connect the appointments Google Calendar (dialer "Booked appointment" results land there). Same Google
 * client and callback as sign-in; the "cal:" state tells the callback it's this flow.
 */
export async function GET(req: NextRequest) {
  await requireHubAdmin();
  if (!isGoogleAuthConfigured()) return new NextResponse("Google isn't set up (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET)", { status: 503 });
  const state = `cal:${randomBytes(24).toString("base64url")}`;
  const jar = await cookies();
  const opts = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, maxAge: 600, path: "/api/auth/google" };
  jar.set(OAUTH_STATE_COOKIE, state, opts);
  // Where to land afterwards: the admin page the dialer was open on.
  const back = req.nextUrl.searchParams.get("back") ?? "";
  jar.set("hlr_cal_back", /^\/admin(\/[\w\-/()]*)?$/.test(back) ? back : "/admin/pipeline", opts);
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: new URL("/api/auth/google/callback", req.url).toString(),
    response_type: "code",
    scope: `openid email ${CALENDAR_SCOPE}`,
    state,
    access_type: "offline",
    prompt: "consent",
    login_hint: APPOINTMENT_CALENDAR,
  }).toString();
  return NextResponse.redirect(url);
}
