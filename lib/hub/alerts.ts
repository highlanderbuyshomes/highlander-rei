import "server-only";
import { notifyAdmins } from "./push";
import { lineInfo } from "./telnyx-activity";
import { claimOnce } from "./db";
import { forwardText, inboxPath } from "./text-forward";
import { prettyPhone } from "./text-forward-format";

// What reaches Steven's phone when something comes in: texts are forwarded to his cell and pushed; missed
// calls and new leads are pushed. None of these throw: they run after the webhook or form has done its work.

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
      }),
    )
    .catch(quiet("text push"));
  await Promise.all([forward, push]);
}

export async function alertMissedCall(m: { from: string; line: string | null; contactId: string | null }): Promise<void> {
  try {
    const info = await lineInfo(m.line);
    await notifyAdmins({ title: `Missed call · ${prettyPhone(m.from)}`, body: info.name, url: inboxPath(info.board, m.contactId), tag: m.contactId ?? m.from });
  } catch (e) {
    quiet("missed-call push")(e);
  }
}

export async function alertNewLead(m: { name: string; source: string; detail?: string | null }): Promise<void> {
  try {
    const body = [m.source, m.detail?.trim()].filter(Boolean).join(" · ");
    await notifyAdmins({ title: `New lead · ${m.name.trim() || "Website visitor"}`, body, url: "/admin/leads" });
  } catch (e) {
    quiet("new-lead push")(e);
  }
}
