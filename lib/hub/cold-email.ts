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

/**
 * Sends one email per contact, in order, a short pause apart. Contacts not on the board or without an
 * email are skipped and reported in `failed`. Every attempt is recorded in hub_cold_emails.
 */
export async function sendColdEmail(
  { board, contactIds, subject, body }: { board: ColdBoard; contactIds: string[]; subject: string; body: string },
  sentBy = "",
): Promise<{ sent: number; failed: { id: string; error: string }[] }> {
  const ids = [...new Set(contactIds.map(String))];
  if (!ghlConfig()) return { sent: 0, failed: ids.map((id) => ({ id, error: "GHL not connected" })) };
  if (!COLD_BOARDS.includes(board)) throw new Error("Pick Sellers or Buyers.");
  if (!subject.trim() || !body.trim()) throw new Error("Write a subject and a message.");
  if (ids.length > MAX_RECIPIENTS) throw new Error(`Send to ${MAX_RECIPIENTS} people or fewer at a time.`);

  const onBoard = new Map((await boardContacts(board)).map((c) => [c.id, c]));
  const failed: { id: string; error: string }[] = [];
  let sent = 0;
  for (const [i, id] of ids.entries()) {
    const c = onBoard.get(id);
    let error: string | null = null;
    if (!c) error = `Not on the ${boardOf(board).label} board`;
    else if (!c.email) error = "No email address";
    else {
      if (i > 0) await sleep(GAP_MS);
      try {
        await sendEmail(id, personalize(subject, c.firstName).trim(), toHtml(personalize(body, c.firstName)));
      } catch (e) {
        error = String((e as Error)?.message ?? e).slice(0, 300) || "Send failed";
      }
    }
    if (error) failed.push({ id, error });
    else sent++;
    await sql`
      INSERT INTO hub_cold_emails (id, board, contact_id, subject, body, status, error, sent_by)
      VALUES (${crypto.randomUUID()}, ${board}, ${id}, ${subject}, ${body}, ${error ? (c?.email ? "failed" : "skipped") : "sent"}, ${error}, ${sentBy})`.catch((e) =>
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
