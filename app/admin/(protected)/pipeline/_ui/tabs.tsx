"use client";

// Copied from the THC admin's src/app/admin/buyers/tabs.tsx.
import Link from "next/link";
import { useBoard } from "./board-context";
import { viewQuery, type BoardView } from "./board-tabs";

/** List View / Pipeline / Inbox switch, far right of each board's filter bar. */
export function ViewToggle({ active }: { active: BoardView }) {
  const { route } = useBoard();
  const href = (t: BoardView) => `${route}${viewQuery(t)}`;
  const views = [
    { key: "list", label: "List View", to: href("list"), icon: <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" /> },
    {
      key: "pipeline",
      label: "Pipeline",
      to: href("pipeline"),
      icon: (
        <>
          <rect x="3" y="4" width="5" height="16" rx="1.5" />
          <rect x="10" y="4" width="5" height="11" rx="1.5" />
          <rect x="17" y="4" width="4" height="7" rx="1.5" />
        </>
      ),
    },
    {
      key: "inbox",
      label: "Inbox",
      to: href("inbox"),
      icon: (
        <>
          <path d="M3 13h5l1.5 3h5l1.5-3h5" />
          <path d="M5.5 5h13L21 13v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5Z" />
        </>
      ),
    },
  ] as const;
  return (
    // Desktop too: the side menu's Pipeline flyout picks the board, not the view.
    <div className="flex h-9 shrink-0 rounded-lg border border-line bg-white p-0.5 shadow-sm">
      {views.map((v) => (
        <Link
          key={v.key}
          href={v.to}
          aria-current={active === v.key ? "page" : undefined}
          className={`flex items-center gap-1.5 rounded-md px-2.5 text-sm font-medium transition-colors ${active === v.key ? "bg-navy text-white shadow-sm" : "text-muted hover:text-ink"}`}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
            {v.icon}
          </svg>
          <span className="max-sm:hidden">{v.label}</span>
        </Link>
      ))}
    </div>
  );
}
