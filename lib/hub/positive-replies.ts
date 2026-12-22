// Copied from the THC admin's src/lib/positive-replies.ts, widened from Buyers to every Pipeline board.
import { sql } from "./db";
import { ghlConfig } from "./ghl";
import { BOARDS, boardOf, type BoardKey } from "./boards";
import { classify, type Sentiment } from "./sentiment";
import { cleanSms } from "./dispo-inbox";

/** A contact on a board whose latest text reads positive and nobody has opened yet. */
export type PositiveReply = { id: string; name: string; text: string; at: number; board: BoardKey };

const DAY = 86_400_000;

/** One board's unread, unhandled GHL threads from the last two weeks, with their latest text. */
async function boardRows(board: BoardKey) {
  const rows = await sql`
    SELECT b.id, COALESCE(m.name, b.name) AS name, m.label, r.body, r.at
    FROM hub_buyers b
    JOIN ${sql.unsafe(boardOf(board).table)} g ON b.id = 'ghl:' || g.contact_id AND g.opp IS NOT NULL
    LEFT JOIN hub_buyer_marks m ON m.buyer_id = b.id
    JOIN LATERAL (
      SELECT body, at FROM hub_buyer_replies WHERE buyer_id = b.id AND NOT outgoing ORDER BY at DESC LIMIT 1
    ) r ON true
    WHERE b.source = 'ghl' AND b.kind = 'buyer'
      AND b.last_in > COALESCE(m.read_at, 0) AND NOT COALESCE(m.handled, false)
      AND b.last_in > ${Date.now() - 14 * DAY}
    ORDER BY r.at DESC
    LIMIT 200`;
  return rows.map((r) => ({
    id: r.id as string,
    name: (r.name as string) || "Unknown",
    text: cleanSms((r.body as string) ?? ""),
    at: Number(r.at),
    label: (r.label as Sentiment | null) ?? null,
    board,
  }));
}

/**
 * Positive replies: GHL text threads (mirrored by syncGhlInbox) from contacts with a card on the board's
 * pipeline (every board when none is given), unread and not handled, from the last two weeks, whose latest
 * text classifies as positive (a label set in the Inbox wins). Newest first. Empty without GHL.
 */
export async function positiveReplies(board?: BoardKey, limit = 30): Promise<PositiveReply[]> {
  if (!ghlConfig()) return [];
  const lists = await Promise.all((board ? [board] : BOARDS.map((b) => b.key)).map(boardRows));
  return lists
    .flat()
    .filter((r) => (r.label ?? classify(r.text)) === "positive")
    .sort((a, b) => b.at - a.at)
    .slice(0, limit)
    .map(({ id, name, text, at, board }) => ({ id, name, text, at, board }));
}
