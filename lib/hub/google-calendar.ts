import "server-only";
import { kvGet, kvSet } from "@/lib/hub/db";

/**
 * Booked appointments from the buyer dialer go on this Google Calendar, with pop-up reminders 10 and 5
 * minutes before. Connected once from the dialer (Google sign-in as this account); the refresh token lives in hub_kv. Same as THC's src/lib/google-calendar.ts.
 */
export const APPOINTMENT_CALENDAR = (process.env.APPOINTMENT_CALENDAR || "admin@flipwithhighlander.com").toLowerCase();
const KV_KEY = "google_calendar";
export const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events";
const REMINDERS = [10, 5];

type Stored = { email: string; refreshToken: string };

export async function calendarConnected(): Promise<boolean> {
  const s = await kvGet<Stored>(KV_KEY).catch(() => null);
  return !!s?.refreshToken && s.email === APPOINTMENT_CALENDAR;
}

/** Back from Google's consent screen: keep the refresh token if it's the appointments account. */
export async function connectCalendar(code: string, redirectUri: string): Promise<"ok" | "wrong-account" | "failed"> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
    cache: "no-store",
  });
  if (!res.ok) return "failed";
  const body = (await res.json()) as { refresh_token?: string; id_token?: string; scope?: string };
  // Straight from Google's token endpoint over TLS, so the payload can be read directly (OIDC code flow).
  const claims = JSON.parse(Buffer.from(body.id_token?.split(".")[1] ?? "", "base64url").toString() || "{}") as {
    aud?: string;
    email?: string;
    email_verified?: boolean;
  };
  if (claims.aud !== process.env.GOOGLE_CLIENT_ID || !claims.email_verified) return "failed";
  if (claims.email?.toLowerCase() !== APPOINTMENT_CALENDAR) return "wrong-account";
  if (!body.refresh_token || !body.scope?.includes(CALENDAR_SCOPE)) return "failed";
  await kvSet(KV_KEY, { email: APPOINTMENT_CALENDAR, refreshToken: body.refresh_token } satisfies Stored);
  return "ok";
}

async function accessToken(): Promise<string> {
  const s = await kvGet<Stored>(KV_KEY);
  if (!s?.refreshToken || s.email !== APPOINTMENT_CALENDAR) throw new Error(`Connect the ${APPOINTMENT_CALENDAR} calendar first`);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: s.refreshToken,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Google Calendar access was revoked: reconnect ${APPOINTMENT_CALENDAR}`);
  return ((await res.json()) as { access_token: string }).access_token;
}

/** Put an appointment on the calendar; returns the event's link. */
export async function bookAppointment(a: { start: number; minutes?: number; title: string; description?: string }): Promise<string | null> {
  const token = await accessToken();
  const end = a.start + (a.minutes ?? 30) * 60_000;
  const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(APPOINTMENT_CALENDAR)}/events`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      summary: a.title,
      description: a.description,
      start: { dateTime: new Date(a.start).toISOString() },
      end: { dateTime: new Date(end).toISOString() },
      reminders: { useDefault: false, overrides: REMINDERS.map((minutes) => ({ method: "popup", minutes })) },
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Google Calendar: ${res.status} ${(await res.text()).slice(0, 200)}`);
  return ((await res.json()) as { htmlLink?: string }).htmlLink ?? null;
}
