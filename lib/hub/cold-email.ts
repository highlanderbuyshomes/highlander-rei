// Marketing (Steven Culebro / eXp Realty): plain-text cold emails to Sellers or Buyers board contacts,
// sent one by one through GHL conversations so replies land in the GHL inbox (and the admin's Inbox).
import { ensureSchema, sql } from "./db";
import { ghlConfig, sendEmail } from "./ghl";
import { boardOf } from "./boards";
import type { MirrorContact, MirrorOpp } from "./buyer-records";

export type ColdBoard = "sellers" | "buyers";
export const COLD_BOARDS: ColdBoard[] = ["sellers", "buyers"];
export const MAX_RECIPIENTS = 200;
const GAP_MS = 400;

export type ColdContact = { id: string; name: string; firstName: string; email: string | null };
export type ColdEmailLog = { id: string; board: string; contactId: string; subject: string; status: string; error: string | null; sentBy: string; sentAt: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Fills `{first_name}` (any case/spacing), or "there" when the contact has no first name. */
export const personalize = (s: string, firstName: string) => s.replace(/\{\s*first_name\s*\}/gi, firstName.trim() || "there");

/** Plain text -> simple HTML: escaped, paragraphs on blank lines, line breaks kept. */
export const toHtml = (body: string) =>
  body
    .trim()
    .split(/\n\s*\n/)
    .map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`)
    .join("");

function toContact(id: string, opp: MirrorOpp | null, c: MirrorContact | null): ColdContact {
  const full = [c?.firstName, c?.lastName].filter(Boolean).join(" ");
  const name = (c?.contactName || c?.name || full || opp?.contactName || c?.companyName || opp?.company || "").trim();
  const firstName = (c?.firstName || name.split(/\s+/)[0] || "").trim();
  const email = (c?.email || opp?.email || "").trim() || null;
  return { id, name, firstName, email };
}

/** Everyone on the board's GHL pipeline (from its local copy), by name. */
export async function boardContacts(board: ColdBoard): Promise<ColdContact[]> {
  await ensureSchema();
  const rows = await sql`SELECT contact_id, opp, contact FROM ${sql.unsafe(boardOf(board).table)} WHERE opp IS NOT NULL`;
  return rows
    .map((r) => toContact(String(r.contact_id), (r.opp as MirrorOpp | null) ?? null, (r.contact as MirrorContact | null) ?? null))
    .sort((a, b) => (a.name || "~").localeCompare(b.name || "~"));
}

export type ColdFailure = { id: string; error: string; status: "failed" | "skipped" | "not_sent" };
export const NOT_SENT_MSG = "Not sent (time limit) — send again";
export const ALREADY_SENT_MSG = "Already sent";

/** Per GHL attempt. Worst case per email (4 attempts + 429 sleeps) is ~69 s, so budget + that stays under maxDuration 300. */
export const SEND_TIMEOUT_MS = 15_000;
/** No new email is started after this long; the rest come back as not_sent. */
export const SEND_BUDGET_MS = 225_000;

/**
 * Sends one email per contact, in order, a short pause apart. Contacts not on the board, without an email,
 * or already sent this subject on this board in the last 12 hours are skipped. Once the time budget is
 * used up the rest are returned as not_sent (nothing recorded for them). Every attempt and skip is
 * recorded in hub_cold_emails.
 */
export async function sendColdEmail(
  { board, contactIds, subject, body }: { board: ColdBoard; contactIds: string[]; subject: string; body: string },
  sentBy = "",
  opts: { now?: () => number; budgetMs?: number; gapMs?: number } = {},
): Promise<{ sent: number; failed: ColdFailure[] }> {
  const now = opts.now ?? Date.now;
  const started = now();
  const budget = opts.budgetMs ?? SEND_BUDGET_MS;
  const gap = opts.gapMs ?? GAP_MS;
  const ids = [...new Set(contactIds.map(String))];
  if (!ghlConfig()) return { sent: 0, failed: ids.map((id) => ({ id, error: "GHL not connected", status: "failed" as const })) };
  if (!COLD_BOARDS.includes(board)) throw new Error("Pick Sellers or Buyers.");
  if (!subject.trim() || !body.trim()) throw new Error("Write a subject and a message.");
  if (ids.length > MAX_RECIPIENTS) throw new Error(`Send to ${MAX_RECIPIENTS} people or fewer at a time.`);

  const [contacts, already] = await Promise.all([
    boardContacts(board),
    sql`
      SELECT DISTINCT contact_id FROM hub_cold_emails
      WHERE board = ${board} AND subject = ${subject} AND status = 'sent' AND sent_at > now() - interval '12 hours' AND contact_id = ANY(${ids})`,
  ]);
  const onBoard = new Map(contacts.map((c) => [c.id, c]));
  const done = new Set(already.map((r) => String(r.contact_id)));
  const failed: ColdFailure[] = [];
  let sent = 0;
  let first = true;
  for (const id of ids) {
    const c = onBoard.get(id);
    let error: string | null = null;
    let status: "sent" | "failed" | "skipped" = "sent";
    if (!c) [error, status] = [`Not on the ${boardOf(board).label} board`, "skipped"];
    else if (!c.email) [error, status] = ["No email address", "skipped"];
    else if (done.has(id)) [error, status] = [ALREADY_SENT_MSG, "skipped"];
    else {
      if (now() - started >= budget) {
        failed.push({ id, error: NOT_SENT_MSG, status: "not_sent" });
        continue;
      }
      if (!first) await sleep(gap);
      first = false;
      try {
        const subj = personalize(subject, c.firstName).replace(/[\r\n\t]+/g, " ").trim();
        await sendEmail(id, subj, toHtml(personalize(body, c.firstName)), { timeoutMs: SEND_TIMEOUT_MS });
      } catch (e) {
        error = String((e as Error)?.message ?? e).slice(0, 300) || "Send failed";
        status = "failed";
      }
    }
    if (error) failed.push({ id, error, status: status as "failed" | "skipped" });
    else sent++;
    await sql`
      INSERT INTO hub_cold_emails (id, board, contact_id, subject, body, status, error, sent_by)
      VALUES (${crypto.randomUUID()}, ${board}, ${id}, ${subject}, ${body}, ${status}, ${error}, ${sentBy})`.catch((e) =>
      console.error("cold email log failed", e),
    );
  }
  return { sent, failed };
}

/** The latest sends, newest first. */
export async function recentColdEmails(limit = 50): Promise<ColdEmailLog[]> {
  await ensureSchema();
  const rows = await sql`SELECT id, board, contact_id, subject, status, error, sent_by, sent_at FROM hub_cold_emails ORDER BY sent_at DESC LIMIT ${limit}`;
  return rows.map((r) => ({
    id: String(r.id),
    board: String(r.board),
    contactId: String(r.contact_id),
    subject: String(r.subject),
    status: String(r.status),
    error: (r.error as string | null) ?? null,
    sentBy: String(r.sent_by ?? ""),
    sentAt: new Date(r.sent_at as string).toISOString(),
  }));
}
