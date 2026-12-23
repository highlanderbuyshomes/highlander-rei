"use client";

import Link from "next/link";
import { BOARDS } from "@/lib/hub/boards";
import { useBoard } from "./board-context";
import { usePopover } from "../../hub-nav";
import { subTab, subTabRow } from "../../_ui/look";

export type BoardView = "list" | "pipeline" | "inbox";

/** `?tab=` for a view; List is the board's front door (no tab). */
export const viewQuery = (view: BoardView) => (view === "list" ? "" : `?tab=${view}`);

const VIEWS: { key: BoardView; label: string }[] = [
  { key: "list", label: "List" },
  { key: "pipeline", label: "Pipeline" },
  { key: "inbox", label: "Inbox" },
];

/** List · Pipeline · Inbox sub-tabs, right under each board's page header. */
export function ViewTabs({ view }: { view: BoardView }) {
  const { route } = useBoard();
  return (
    <nav aria-label="Views" className={subTabRow}>
      {VIEWS.map((v) => (
        <Link key={v.key} href={`${route}${viewQuery(v.key)}`} aria-current={v.key === view ? "page" : undefined} className={subTab(v.key === view)}>
          {v.label}
        </Link>
      ))}
    </nav>
  );
}

const Svg = ({ className, children }: { className: string; children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

/**
 * Sellers / Buyers / Agent Outreach / Investors picker, first in each board's toolbar. Same look as the
 * Dashboard's "Everyone" picker. Switching boards keeps the view.
 */
export function BoardPicker({ view }: { view: BoardView }) {
  const board = useBoard();
  const { open, setOpen, ref } = usePopover();
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`Board: ${board.label}`}
        className={`flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm font-medium text-ink transition-colors hover:bg-canvas max-sm:gap-1.5 max-sm:px-2.5 ${open ? "ring-2 ring-ink/10" : ""}`}
      >
        <Svg className="h-4 w-4 shrink-0 text-muted">
          <rect x="3" y="4" width="5" height="16" rx="1.5" />
          <rect x="10" y="4" width="5" height="11" rx="1.5" />
          <rect x="17" y="4" width="4" height="7" rx="1.5" />
        </Svg>
        <span className="max-w-[160px] truncate">{board.label}</span>
        <Svg className={`h-3.5 w-3.5 text-muted transition-transform ${open ? "rotate-180" : ""}`}>
          <path d="m6 9 6 6 6-6" />
        </Svg>
      </button>
      {open && (
        <nav
          aria-label="Boards"
          className="animate-menu-in absolute left-0 top-full z-40 mt-2 w-60 rounded-xl border border-line bg-white p-1.5 shadow-[0_24px_60px_-16px_rgba(17,17,16,0.3)]"
        >
          {BOARDS.map((b) => {
            const on = b.key === board.key;
            return (
              <Link
                key={b.key}
                href={`${b.route}${viewQuery(view)}`}
                onClick={() => setOpen(false)}
                aria-current={on ? "page" : undefined}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${on ? "bg-ink/[0.05] font-medium" : "hover:bg-canvas"}`}
              >
                <span className="min-w-0 flex-1 truncate">{b.label}</span>
                {on && (
                  <Svg className="h-4 w-4 text-navy">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </Svg>
                )}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
