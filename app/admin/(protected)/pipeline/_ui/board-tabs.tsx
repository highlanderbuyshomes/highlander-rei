"use client";

import Link from "next/link";
import { BOARDS } from "@/lib/hub/boards";
import { useBoard } from "./board-context";

export type BoardView = "list" | "pipeline" | "inbox";

/** `?tab=` for a view; List View is the board's front door (no tab). */
export const viewQuery = (view: BoardView) => (view === "list" ? "" : `?tab=${view}`);

/** Sellers · Buyers · Agent Outreach · Investors, above each view. Switching boards keeps the view. */
export function BoardTabs({ view }: { view: BoardView }) {
  const board = useBoard();
  return (
    <nav aria-label="Pipelines" className="flex shrink-0 gap-5 overflow-x-auto border-b border-line bg-white px-4 [scrollbar-width:none] sm:px-6">
      {BOARDS.map((b) => {
        const on = b.key === board.key;
        return (
          <Link
            key={b.key}
            href={`${b.route}${viewQuery(view)}`}
            aria-current={on ? "page" : undefined}
            className={`-mb-px shrink-0 whitespace-nowrap border-b-2 py-2.5 text-sm font-semibold transition-colors ${
              on ? "border-gold text-navy" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {b.label}
          </Link>
        );
      })}
    </nav>
  );
}
