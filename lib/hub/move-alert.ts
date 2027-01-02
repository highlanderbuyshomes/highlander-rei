import "server-only";
import { alertMove } from "./alerts";
import type { BoardKey } from "./boards";
import { contactName, getContact, type GhlContact } from "./ghl";
import { buyersPipeline } from "./ghl-buyers";

/**
 * Phone alert for a lead moved in Highlander (Pipeline drag, Move to another board, Add to pipeline): looks up
 * the stage's name and, if not given, the lead's name. Runs after the move; never throws.
 */
export async function notifyMove(m: { contactId: string | null; name?: string; board: BoardKey; stageId: string; by: string; fromBoard?: BoardKey | null }): Promise<void> {
  if (!m.contactId) return;
  try {
    const [p, name] = await Promise.all([
      buyersPipeline(m.board).catch(() => null),
      m.name ? Promise.resolve(m.name) : getContact(m.contactId).then((c) => contactName(c as GhlContact)).catch(() => ""),
    ]);
    const stage = p?.stages.find((s) => s.id === m.stageId)?.name ?? "a new stage";
    await alertMove({ contactId: m.contactId, name: name ?? "", board: m.board, stage, by: m.by, fromBoard: m.fromBoard ?? null });
  } catch {
    console.error("move-alert: failed");
  }
}
