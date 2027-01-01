import "server-only";
import { FB_DEALS_NUMBER } from "@/lib/fb-deals/model";
import { highlanderLines, ownerCell } from "./owner-cell";
import { lineInfo } from "./telnyx-activity";
import { telnyxSms } from "./text-lines";
import { forwardBody, shouldForward } from "./text-forward-format";

const SITE = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "https://highlanderrei.com").replace(/\/$/, "");

/** Inbox path for a thread on a board (or the board's Inbox without a contact). Push alerts use this. */
export function inboxPath(board: string, contactId: string | null): string {
  return `/admin/inbox/${board}${contactId ? `?c=${encodeURIComponent(contactId)}` : ""}`;
}

/** The same, as a full link for the forwarded SMS. */
export const inboxUrl = (board: string, contactId: string | null) => `${SITE()}${inboxPath(board, contactId)}`;

/**
 * Sends a copy of an inbound text to the owner's cell, from the line it came in on (10DLC approved);
 * if that send fails, once more from the main line. Never throws: the webhook's own work comes first.
 */
export async function forwardText(input: { line: string | null; from: string; name: string | null; text: string; media: string[]; contactId: string | null }): Promise<void> {
  try {
    const [owner, lines, info] = await Promise.all([ownerCell(), highlanderLines(), lineInfo(input.line)]);
    if (!shouldForward({ from: input.from, text: input.text, owner, lines }) || !owner) return;
    const line = input.line ?? FB_DEALS_NUMBER;
    const body = forwardBody({ line, lineName: info.name, from: input.from, name: input.name, text: input.text, media: input.media, url: inboxUrl(info.board, input.contactId) });
    try {
      await telnyxSms(line, owner, body);
    } catch {
      await telnyxSms(FB_DEALS_NUMBER, owner, body);
    }
  } catch {
    // Telnyx error details can quote phone numbers, and the repo is public: log only that it failed.
    console.error("text-forward: forward failed");
  }
}
