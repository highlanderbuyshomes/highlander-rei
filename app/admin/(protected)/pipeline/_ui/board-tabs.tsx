"use client";

import Link from "next/link";
import { BOARDS } from "@/lib/hub/boards";
import { useBoard } from "./board-context";
import { subTab, subTabRow } from "../../_ui/look";

export type BoardView = "list" | "pipeline" | "inbox";

/** `?tab=` for a view; List View is the board's front door (no tab). */
export const viewQuery = (view: BoardView) => (view === "list" ? "" : `?tab=${view}`);

/** Sellers · Buyers · Agent Outreach · Investors, above each view. Switching boards keeps the view. */
export function BoardTabs({ view }: { view: BoardView }) {
  const board = useBoard();
  return (
    <nav aria-label="Pipelines" className={subTabRow}>
      {BOARDS.map((b) => {
        const on = b.key === board.key;
        return (
          <Link
            key={b.key}
            href={`${b.route}${viewQuery(view)}`}
            aria-current={on ? "page" : undefined}
            className={subTab(on)}
          >
            {b.label}
          </Link>
        );
      })}
    </nav>
  );
}
