// Copied from the THC admin's src/lib/revalidate-boards.ts.
import { revalidatePath } from "next/cache";
import { BOARD_VIEWS, BOARDS, boardHref } from "./boards";

/**
 * Re-render every board page (Inbox, List and Pipeline for each board, and the Dashboard that totals
 * them). They share one inbox, notes, calls and contacts, so a change made from one can show on another.
 */
export function revalidateBoards() {
  for (const view of BOARD_VIEWS) for (const b of BOARDS) revalidatePath(boardHref(view, b.key));
  revalidatePath("/admin/dashboard");
}
