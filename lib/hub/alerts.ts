import "server-only";
import { notifyAdmins } from "./push";
import { lineInfo } from "./telnyx-activity";
import { claimOnce, kvGet } from "./db";
import { parsePrefs, prefsKey } from "./notify-prefs";
import { forwardText, inboxPath } from "./text-forward";
import { prettyPhone } from "./text-forward-format";
import { boardOf, type BoardKey } from "./boards";
import { ownerUser } from "./owner-cell";
import { telnyxSms } from "./text-lines";
import { FB_DEALS_NUMBER } from "@/lib/fb-deals/model";
import { homeByMls } from "@/lib/homes/listings";
import { homeAlertSettings } from "@/lib/homes/store";

// What reaches Steven's phone when something comes in: texts are forwarded to his cell and pushed; missed
// calls and new leads are pushed; a client hearting a home is pushed and texted. None of these throw: they run after the webhook or form has done its work.

const quiet = (what: string) => (e: unknown) => console.error(`alerts: ${what} failed`, e instanceof Error ? e.message : "unknown error");

export async function alertText(m: { from: string; to: string | null; text: string; media: string[]; contactId: string | null; name: string | null; messageId?: string | null }): Promise<void> {
  // Telnyx may deliver the same text twice (retry / failover): alert once per message id.
  if (m.messageId && !(await claimOnce(`telnyx_alert:${m.messageId}`).catch(() => true))) return;
  const forward = Promise.resolve()
    .then(() => forwardText({ line: m.to, from: m.from, name: m.name, text: m.text, media: m.media, contactId: m.contactId }))
    .catch(quiet("forward"));
  const push = lineInfo(m.to)
    .then((info) =>
      notifyAdmins({
        title: `Text · ${m.name?.trim() || prettyPhone(m.from)}`,
        body: m.text.trim() || (m.media.length ? "📷 Picture" : ""),
        url: inboxPath(info.board, m.contactId),
        tag: m.contactId ?? m.from,
      }, "text"),
    )
    .catch(quiet("text push"));
  await Promise.all([forward, push]);
}

export async function alertMissedCall(m: { from: string; line: string | null; contactId: string | null }): Promise<void> {
  try {
    const info = await lineInfo(m.line);
    await notifyAdmins({ title: `Missed call · ${prettyPhone(m.from)}`, body: info.name, url: inboxPath(info.board, m.contactId), tag: m.contactId ?? m.from }, "call");
  } catch (e) {
    quiet("missed-call push")(e);
  }
}

export async function alertVoicemail(m: { from: string; line: string | null; contactId: string | null; secs: number | null }): Promise<void> {
  try {
    const info = await lineInfo(m.line);
    const len = m.secs ? ` · ${Math.floor(m.secs / 60)}:${String(m.secs % 60).padStart(2, "0")}` : "";
    await notifyAdmins({ title: `New voicemail · ${prettyPhone(m.from)}`, body: `${info.name}${len}`, url: inboxPath(info.board, m.contactId), tag: `vm:${m.contactId ?? m.from}` }, "call");
  } catch (e) {
    quiet("voicemail push")(e);
  }
}

export async function alertNewLead(m: { name: string; source: string; detail?: string | null }): Promise<void> {
  try {
    const body = [m.source, m.detail?.trim()].filter(Boolean).join(" · ");
    await notifyAdmins({ title: `New lead · ${m.name.trim() || "Website visitor"}`, body, url: "/admin/leads" }, "lead");
  } catch (e) {
    quiet("new-lead push")(e);
  }
}

const SITE = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "https://highlanderrei.com").replace(/\/$/, "");
const HOMES_PATH = "/admin/marketing/homes";
const money = (n: number | null) => (n == null ? "" : `$${Math.round(n).toLocaleString("en-US")}`);

/**
 * A client hearted a home on their Home alerts page: push it and text it to the owner's cell, once per person
 * per home (un-hearting and hearting again doesn't alert twice). `by` is a guest on the buyer's link, if not them.
 */
export async function alertHeart(m: { buyerId: string; buyerName: string; by: { id: string; name: string } | null; mls: string }): Promise<void> {
  try {
    if (!(await claimOnce(`home_heart_alert:${m.buyerId}:${m.by?.id ?? "owner"}:${m.mls}`).catch(() => true))) return;
    const home = await homeByMls(m.mls).catch(() => null);
    const who = m.by ? `${m.by.name.trim() || "A guest"} (on ${m.buyerName.trim() || "a buyer"}'s link)` : m.buyerName.trim() || "A buyer";
    const where = home ? [home.address, home.city].filter(Boolean).join(", ") : `MLS #${m.mls}`;
    const detail = [where, money(home?.price ?? null)].filter(Boolean).join(" · ");
    const push = notifyAdmins({ title: `♥ ${who} liked a home`, body: detail, url: HOMES_PATH, tag: `heart:${m.buyerId}:${m.mls}` }, "heart").catch(quiet("heart push"));
    const text = Promise.all([ownerUser(), homeAlertSettings().catch(() => ({ textFrom: null }))])
      .then(async ([user, { textFrom }]) => {
        const owner = user?.cell;
        if (!owner) return;
        // Heart alerts off in Settings → Notifications: no text either.
        if (!parsePrefs(await kvGet(prefsKey(user.id)).catch(() => null)).push.heart) return;
        const body = `♥ ${who} liked a home\n${detail}\n${SITE()}${HOMES_PATH}`;
        const line = textFrom ?? FB_DEALS_NUMBER;
        try {
          await telnyxSms(line, owner, body);
        } catch {
          if (line !== FB_DEALS_NUMBER) await telnyxSms(FB_DEALS_NUMBER, owner, body);
          else throw new Error("send failed");
        }
      })
      // Telnyx errors can quote phone numbers, and the repo is public: log only that it failed.
      .catch(() => console.error("alerts: heart text failed"));
    await Promise.all([push, text]);
  } catch (e) {
    quiet("heart alert")(e);
  }
}

/** A lead changed stage, or moved to another board, in Highlander. */
export async function alertMove(m: { contactId: string; name: string; board: BoardKey; stage: string; by: string; fromBoard?: BoardKey | null }): Promise<void> {
  try {
    const to = boardOf(m.board).label;
    const where = m.fromBoard && m.fromBoard !== m.board ? `${boardOf(m.fromBoard).label} → ${to} · ${m.stage}` : `${to} → ${m.stage}`;
    await notifyAdmins(
      { title: `Moved · ${m.name.trim() || "A lead"}`, body: `${where}${m.by ? ` · by ${m.by}` : ""}`, url: inboxPath(m.board, m.contactId), tag: `move:${m.contactId}` },
      "move",
    );
  } catch (e) {
    quiet("move push")(e);
  }
}
