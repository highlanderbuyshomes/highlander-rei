import { Resend } from "resend";
import { homesEmail, type EmailHome } from "./emails";
import { homesFor, photosFor } from "./listings";
import { agentBrand, buyerRecord, buyerRecords, firstName, homeLink, searchOf } from "./portal";
import { searchReady } from "./search";
import { ensureBuyer, getBuyer, listBuyers, saveBuyer, searchTitle, type HomeBuyer } from "./store";
import type { ListingFacts } from "./search";

const IN_EMAIL = 6;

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
  return top.map((h) => ({ ...h, photo: photos[h.mls]?.[0] ?? null, url: homeLink(b, h.mls, preview) }));
}

/**
 * Email a buyer their home page with the newest matches. With `testTo`, the same email goes to that address
 * marked as a test, and nothing about the buyer changes.
 */
export async function sendHomeLink(buyerId: string, testTo?: string): Promise<{ ok: true; homes: number; to: string; link: string } | { error: string }> {
  const rec = await buyerRecord(buyerId);
  if (!rec) return { error: "That buyer isn't on the Buyers pipeline anymore." };
  const search = searchOf(rec);
  if (!searchReady(search)) return { error: "Their buy box has no area yet. Add a city or county first." };
  const to = (testTo || rec.email || "").trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return { error: "No email address for this buyer." };
  const b = await ensureBuyer({ id: rec.id, name: rec.name, email: rec.email ?? "", phone: rec.phone ?? "" });
  const homes = await homesFor(search, { limit: 200 });
  const brand = await agentBrand();
  const mail = homesEmail({
    brand,
    firstName: firstName(rec.name),
    kind: "welcome",
    searchTitle: searchTitle(search),
    homes: await emailHomes(b, homes, !!testTo),
    total: homes.length,
    link: homeLink(b, undefined, !!testTo),
    ...(testTo ? { test: { buyerName: rec.name } } : {}),
  });
  try {
    await deliver(to, mail, brand.email);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "The email didn't send." };
  }
  if (!testTo) {
    // Everything on the page now counts as sent: alerts only bring what's new from here on.
    b.sent = [...new Set([...b.sent, ...homes.map((h) => h.mls)])];
    b.lastAlertAt = new Date().toISOString();
    b.lastCheckedAt = b.lastAlertAt;
    await saveBuyer(b);
  }
  return { ok: true, homes: homes.length, to, link: homeLink(b) };
}

/** Arizona hour (no daylight saving). Daily digests go out at 7am. */
const azHour = (d: Date) => (d.getUTCHours() + 17) % 24;

/** The hourly run: new matches for every buyer with alerts on. Counts only (the cron repo is public). */
export async function runHomeAlerts(now = new Date()): Promise<{ buyers: number; emailed: number; homes: number; failed: number }> {
  const out = { buyers: 0, emailed: 0, homes: 0, failed: 0 };
  const brand = await agentBrand();
  const portals = (await listBuyers()).filter((b) => b.alerts !== "off");
  if (!portals.length) return out;
  const records = new Map((await buyerRecords()).map((r) => [r.id, r]));
  for (const listed of portals) {
    out.buyers++;
    try {
      const b = (await getBuyer(listed.id))!;
      const rec = records.get(b.id);
      if (!rec?.email) continue;
      const search = searchOf(rec);
      if (!searchReady(search)) continue;
      const homes = await homesFor(search, { limit: 200 });
      const fresh = homes.filter((h) => !b.sent.includes(h.mls) && !b.passed.includes(h.mls));
      // First look: what's already out there is on their page; only later listings are "new".
      if (!b.lastCheckedAt) {
        b.sent = [...new Set([...b.sent, ...homes.map((h) => h.mls)])];
        b.lastCheckedAt = now.toISOString();
        await saveBuyer(b);
        continue;
      }
      const due = b.alerts === "instant" || azHour(now) === 7;
      if (fresh.length && due) {
        const mail = homesEmail({
          brand,
          firstName: firstName(rec.name),
          kind: "alert",
          searchTitle: searchTitle(search),
          homes: await emailHomes(b, fresh),
          total: homes.length,
          link: homeLink(b),
        });
        await deliver(rec.email, mail, brand.email);
        b.sent = [...new Set([...b.sent, ...fresh.map((h) => h.mls)])];
        b.lastAlertAt = now.toISOString();
        out.emailed++;
        out.homes += fresh.length;
      }
      b.lastCheckedAt = now.toISOString();
      await saveBuyer(b);
    } catch {
      out.failed++;
    }
  }
  return out;
}
