// Copied from the THC admin's src/lib/revalidate-boards.ts.
import { revalidatePath } from "next/cache";
import { BOARDS } from "./boards";

/**
 * Re-render every Pipeline board (and the Dashboard that totals them). They share one inbox, notes,
 * calls and contacts, so a change made from one board can show on another.
 */
export function revalidateBoards() {
  for (const b of BOARDS) revalidatePath(b.route);
  revalidatePath("/admin/dashboard");
}
