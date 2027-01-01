import { Resend } from "resend";
import { homesEmail, langOf, type EmailHome } from "./emails";
import { homesFor, photosFor } from "./listings";
import { agentBrand, alertBuyerRecords, buyerRecord, firstName, homeLink, homesBase, searchOf } from "./portal";
import { photoUrl } from "./photo";
import { searchReady } from "./search";
import { channelsOf, sendToOf, ensureBuyer, getBuyer, homeAlertSettings, listBuyers, saveBuyer, type AlertChannel, type HomeBuyer } from "./store";
import { areaOf, homesText, textHomes } from "./texts";
import type { ListingFacts } from "./search";

/** The email features one home; the button under it opens the rest. */
const IN_EMAIL = 1;

const bareEmail = (s: string) => s.match(/<([^>]+)>/)?.[1] ?? s.trim();

async function deliver(to: string, mail: { subject: string; html: string; text: string }, replyTo: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("Email isn't set up (RESEND_API_KEY).");
  const from = bareEmail(process.env.HOMES_FROM_EMAIL || process.env.RESEND_FROM_EMAIL || "noreply@highlanderrei.com");
  const brand = await agentBrand();
  const { error } = await new Resend(key).emails.send({
    from: `${brand.name} <${from}>`,
    to: [to],
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    ...(replyTo ? { replyTo } : {}),
  });
  if (error) throw new Error(error.message);
}

async function emailHomes(b: HomeBuyer, homes: ListingFacts[], preview = false): Promise<EmailHome[]> {
  const top = homes.slice(0, IN_EMAIL);
  const photos = await photosFor(top.map((h) => h.mls));
  return top.map((h) => ({ ...h, photo: photos[h.mls]?.[0] ? photoUrl(photos[h.mls][0], 1200, homesBase()) : null, url: homeLink(b, h.mls, preview) }));
}

export type SendResult = { ok: true; homes: number; to: string; link: string; emailed: boolean; texted: boolean; problems: string[] } | { error: string };

/** One send of a buyer's link over their channels. Nothing is marked; callers do that. */
async function deliverBoth(input: {
  b: HomeBuyer;
  rec: { name: string; email?: string | null; phone?: string | null; source?: string | null; tags?: string[] | null };
  kind: "welcome" | "alert" | "digest";
  search: ReturnType<typeof searchOf>;
  homes: ListingFacts[];
  shown: ListingFacts[];
  fresh: number;
  channels: AlertChannel[];
  emailTo: string;
  phoneTo: string;
  test?: { buyerName: string };
}): Promise<{ emailed: boolean; texted: boolean; problems: string[] }> {
  const { b, rec, search, homes, test } = input;
  const brand = await agentBrand();
  const out = { emailed: false, texted: false, problems: [] as string[] };
  const preview = !!test;
  const lang = langOf(rec);
  if (input.channels.includes("email")) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.emailTo)) out.problems.push("no email address");
    else {
      try {
        const mail = homesEmail({
          brand,
          firstName: firstName(rec.name),
          kind: input.kind,
          homes: await emailHomes(b, input.shown, preview),
          total: homes.length,
          link: homeLink(b, undefined, preview),
          lang,
          ...(input.kind === "alert" ? { fresh: input.fresh } : {}),
          ...(test ? { test } : {}),
        });
        await deliver(input.emailTo, mail, brand.email);
        out.emailed = true;
      } catch (e) {
        out.problems.push(`email: ${e instanceof Error ? e.message : "didn't send"}`);
      }
    }
  }
  if (input.channels.includes("text")) {
    const { textFrom } = await homeAlertSettings();
    if (!textFrom) out.problems.push("pick a number to text from (Home alerts → Texts)");
    else if (!input.phoneTo.trim()) out.problems.push("no mobile number");
    else {
      try {
        await textHomes(textFrom, input.phoneTo, homesText({ brand, firstName: firstName(rec.name), fresh: input.fresh, total: homes.length, area: areaOf(search), link: homeLink(b, undefined, preview), lang, ...(test ? { test } : {}) }));
        out.texted = true;
      } catch (e) {
        out.problems.push(`text: ${e instanceof Error ? e.message : "didn't send"}`);
      }
    }
  }
  return out;
}

/**
 * Send a buyer their home page (email and/or text, per their channels) with the newest matches. With `test`,
 * the same email and text go to those addresses, marked as a test, and nothing about the buyer changes.
 */
export async function sendHomeLink(buyerId: string, test?: { email?: string; phone?: string }): Promise<SendResult> {
  const rec = await buyerRecord(buyerId);
  if (!rec) return { error: "That buyer isn't on the Buyers pipeline anymore." };
  if (!searchReady(searchOf(rec))) return { error: "Their buy box has no area yet. Add a city or county first." };
  const b = await ensureBuyer({ id: rec.id, name: rec.name, email: rec.email ?? "", phone: rec.phone ?? "" });
  const search = searchOf(rec, b);
  const homes = await homesFor(search, { limit: 200 });
  const channels: AlertChannel[] = test ? (["email", "text"] as AlertChannel[]).filter((c) => (c === "email" ? test.email : test.phone)?.trim()) : channelsOf(b);
  if (!channels.length) return { error: test ? "Add your email or phone for tests." : "Turn on email or text for this buyer first." };
  const to0 = sendToOf(b, rec);
  const emailTo = (test ? test.email : to0.email)?.trim() ?? "";
  const phoneTo = (test ? test.phone : to0.phone)?.trim() ?? "";
  const r = await deliverBoth({ b, rec, kind: "welcome", search, homes, shown: homes.slice(0, IN_EMAIL), fresh: 0, channels, emailTo, phoneTo, ...(test ? { test: { buyerName: rec.name } } : {}) });
  if (!r.emailed && !r.texted) return { error: `Nothing went out: ${r.problems.join("; ")}.` };
  if (!test) {
    // Everything on the page now counts as sent: alerts only bring what's new from here on.
    const now = new Date().toISOString();
    b.sent = [...new Set([...b.sent, ...homes.map((h) => h.mls)])];
    b.lastAlertAt = now;
    b.lastCheckedAt = now;
    if (r.texted) b.lastTextAt = now;
    await saveBuyer(b);
  }
  const to = [r.emailed ? emailTo : null, r.texted ? phoneTo : null].filter(Boolean).join(" and ");
  return { ok: true, homes: homes.length, to, link: homeLink(b), emailed: r.emailed, texted: r.texted, problems: r.problems };
}

/** Arizona time (no daylight saving): hour and weekday. */
const azTime = (d: Date) => new Date(d.getTime() - 7 * 3_600_000);
const azHour = (d: Date) => azTime(d).getUTCHours();
/** Twice a week: Monday and Thursday mornings at 9 (AZ). */
export const TWICE_WEEKLY = { days: [1, 4], hour: 9, label: "Mon & Thu, 9am" };
const azDay = (d: Date) => azTime(d).toISOString().slice(0, 10);
/**
 * Whether a buyer's alert can go out on this run. Daily and twice-weekly go at the first run from their hour on
 * (7am / 9am AZ), not only in that hour, so a late or skipped run doesn't lose the day's alert; once sent, not
 * again that day.
 */
export function dueNow(alerts: HomeBuyer["alerts"], now: Date, lastAlertAt: string | null): boolean {
  if (alerts === "instant") return true;
  const sentToday = Boolean(lastAlertAt) && azDay(new Date(lastAlertAt!)) === azDay(now);
  if (alerts === "daily") return azHour(now) >= 7 && !sentToday;
  if (alerts === "twice_weekly") {
    const az = azTime(now);
    return TWICE_WEEKLY.days.includes(az.getUTCDay()) && az.getUTCHours() >= TWICE_WEEKLY.hour && !sentToday;
  }
  return false;
}

/** The hourly run: new matches for every buyer with alerts on. Counts only (the cron repo is public). */
export async function runHomeAlerts(now = new Date()): Promise<{ buyers: number; emailed: number; texted: number; homes: number; failed: number }> {
  const out = { buyers: 0, emailed: 0, texted: 0, homes: 0, failed: 0 };
  const portals = (await listBuyers()).filter((b) => b.alerts !== "off");
  if (!portals.length) return out;
  // Only buyers at Lender Hand Off through Under Contract get alerts (a buyer moved to Closed or Lost stops).
  const records = new Map((await alertBuyerRecords()).map((r) => [r.id, r]));
  for (const listed of portals) {
    out.buyers++;
    try {
      const b = (await getBuyer(listed.id))!;
      const rec = records.get(b.id);
      if (!rec) continue;
      const search = searchOf(rec, b);
      if (!searchReady(search)) continue;
      const homes = await homesFor(search, { limit: 200 });
      // Keeps their page fast: photos are already cached when they open it.
      await photosFor(homes.map((h) => h.mls)).catch(() => null);
      const fresh = homes.filter((h) => !b.sent.includes(h.mls) && !b.passed.includes(h.mls));
      // First look: what's already out there is on their page; only later listings are "new".
      if (!b.lastCheckedAt) {
        b.sent = [...new Set([...b.sent, ...homes.map((h) => h.mls)])];
        b.lastCheckedAt = now.toISOString();
        await saveBuyer(b);
        continue;
      }
      const weekly = b.alerts === "twice_weekly";
      // Twice a week goes out even with nothing new (the link is the point); the others only with new homes.
      if (dueNow(b.alerts, now, b.lastAlertAt) && (fresh.length || weekly)) {
        const channels = channelsOf(b).filter((c) => c === "email" || weekly);
        const unseen = homes.filter((h) => !b.passed.includes(h.mls));
        const r = await deliverBoth({ b, rec, kind: fresh.length ? "alert" : "digest", search, homes, shown: (fresh.length ? fresh : unseen).slice(0, IN_EMAIL), fresh: fresh.length, channels, emailTo: sendToOf(b, rec).email, phoneTo: sendToOf(b, rec).phone });
        if (r.emailed || r.texted) {
          b.sent = [...new Set([...b.sent, ...fresh.map((h) => h.mls)])];
          b.lastAlertAt = now.toISOString();
          if (r.texted) b.lastTextAt = b.lastAlertAt;
          out.emailed += Number(r.emailed);
          out.texted += Number(r.texted);
          out.homes += fresh.length;
        }
      }
      b.lastCheckedAt = now.toISOString();
      await saveBuyer(b);
    } catch {
      out.failed++;
    }
  }
  return out;
}
