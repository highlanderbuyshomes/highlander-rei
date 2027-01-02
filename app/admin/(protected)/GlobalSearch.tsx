"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon, NAV_ITEMS } from "./nav-items";
import type { SearchHit, SearchResults } from "@/lib/hub/global-search";

// The header's search box (desktop): pages and Settings tabs match as you type; people, texts and E-Sign
// documents come from /api/admin/find. ⌘K or / focuses it; arrows move, Enter opens, Esc closes.

const SETTINGS = [
  ["password", "Password"],
  ["team", "Team"],
  ["connections", "API Connections"],
  ["boards", "Boards"],
  ["dialer", "Dialer outcomes"],
  ["numbers", "Phone Numbers"],
  ["notifications", "Notifications"],
  ["arv", "ARV Accuracy"],
  ["offers", "Offer Forms"],
  ["templates", "Templates"],
] as const;
const PAGES: SearchHit[] = [
  ...NAV_ITEMS.map((p) => ({ id: `page:${p.key}`, title: p.label, sub: "Page", href: p.href })),
  ...SETTINGS.map(([k, label]) => ({ id: `set:${k}`, title: label, sub: "Settings", href: `/admin/settings?tab=${k}` })),
];
const EMPTY: SearchResults = { people: [], messages: [], documents: [] };

type Group = { key: string; label: string; icon: React.ReactNode; hits: SearchHit[] };
const ICONS = {
  pages: <path d="M4 5h16M4 12h16M4 19h10" />,
  people: (
    <>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </>
  ),
  messages: <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v10a1.5 1.5 0 0 1-1.5 1.5H9l-5 4z" />,
  documents: <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4" />,
};

/** The matched part of a title in ink, the rest muted. */
function Mark({ text, q }: { text: string; q: string }) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="bg-transparent font-semibold text-ink">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

export function GlobalSearch() {
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [res, setRes] = useState<{ q: string; r: SearchResults } | null>(null);
  const [active, setActive] = useState(0);
  const term = q.trim();

  // ⌘K / Ctrl+K anywhere, or "/" when not typing, focuses the box.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        input.current?.focus();
        input.current?.select();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Clicking outside closes it.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  // People, texts and documents: 200ms after typing stops; a newer search wins.
  useEffect(() => {
    if (term.length < 2) return;
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/admin/find?q=${encodeURIComponent(term)}`, { signal: ctl.signal })
        .then((r) => (r.ok ? (r.json() as Promise<SearchResults>) : EMPTY))
        .then((r) => setRes({ q: term, r }))
        .catch(() => {});
    }, 200);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [term]);

  const loading = term.length >= 2 && res?.q !== term;
  const found = term.length >= 2 && res?.q === term ? res.r : EMPTY;
  const groups: Group[] = useMemo(() => {
    const pages = term ? PAGES.filter((p) => p.title.toLowerCase().includes(term.toLowerCase())).slice(0, 5) : [];
    return [
      { key: "people", label: "People", icon: ICONS.people, hits: found.people },
      { key: "pages", label: "Pages", icon: ICONS.pages, hits: pages },
      { key: "messages", label: "Texts", icon: ICONS.messages, hits: found.messages },
      { key: "documents", label: "E-Sign", icon: ICONS.documents, hits: found.documents },
    ].filter((g) => g.hits.length > 0);
  }, [term, found]);
  const flat = groups.flatMap((g) => g.hits);
  const at = Math.min(active, Math.max(0, flat.length - 1));

  const close = () => {
    setOpen(false);
    setQ("");
    input.current?.blur();
  };
  // Enter clicks the row's link, so it opens exactly as a click would.
  const go = (hit: SearchHit) => document.getElementById(`gs-${hit.id}`)?.click();

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      if (q) setQ("");
      else {
        setOpen(false);
        input.current?.blur();
      }
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!flat.length) return;
      setActive((at + (e.key === "ArrowDown" ? 1 : -1) + flat.length) % flat.length);
    } else if (e.key === "Enter" && flat[at]) {
      e.preventDefault();
      go(flat[at]);
    }
  };

  const showPanel = open && term.length > 0;
  let n = -1;
  return (
    <div ref={box} className="relative hidden w-full max-w-[560px] lg:block">
      <label className="group flex h-10 items-center gap-2.5 rounded-full border border-transparent bg-ink/[0.045] px-4 text-muted transition-colors focus-within:border-line focus-within:bg-white focus-within:shadow-[0_1px_2px_rgba(17,17,16,0.06)] hover:bg-ink/[0.06] focus-within:hover:bg-white">
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4 4" />
        </svg>
        <input
          ref={input}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Search Highlander"
          aria-label="Search people, texts, documents and pages"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls="global-search-results"
          aria-activedescendant={showPanel && flat[at] ? `gs-${flat[at].id}` : undefined}
          autoComplete="off"
          spellCheck={false}
          className="field-bare h-full min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted"
        />
        {q ? (
          <button type="button" onClick={() => (setQ(""), input.current?.focus())} aria-label="Clear search" className="grid h-6 w-6 place-items-center rounded-full text-muted hover:bg-ink/[0.06] hover:text-ink">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        ) : (
          <kbd className="hidden rounded-md border border-line bg-white px-1.5 py-0.5 font-sans text-[11px] font-medium text-muted xl:inline">⌘K</kbd>
        )}
      </label>

      {showPanel && (
        <div
          id="global-search-results"
          role="listbox"
          aria-label="Search results"
          className="animate-menu-in absolute inset-x-0 top-full z-50 mt-2 max-h-[min(70vh,560px)] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-white p-2 text-ink shadow-[0_24px_60px_-16px_rgba(17,17,16,0.28)]"
        >
          {groups.map((g) => (
            <div key={g.key} className="py-1" role="group" aria-label={g.label}>
              <div className="px-3 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">{g.label}</div>
              {g.hits.map((h) => {
                n += 1;
                const i = n;
                const on = i === at;
                return (
                  <a
                    key={h.id}
                    id={`gs-${h.id}`}
                    href={h.href}
                    role="option"
                    aria-selected={on}
                    onMouseEnter={() => setActive(i)}
                    onClick={close}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors ${on ? "bg-navy/[0.07]" : ""}`}
                  >
                    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${on ? "bg-white text-navy" : "bg-ink/[0.05] text-muted"}`}>
                      <Icon size={15}>{g.icon}</Icon>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-ink/85">
                        <Mark text={h.title} q={term} />
                      </span>
                      {h.sub && <span className="block truncate text-xs text-muted">{h.sub}</span>}
                    </span>
                    {on && (
                      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-navy" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M9 10l-4 4 4 4M5 14h11a3 3 0 0 0 3-3V5" />
                      </svg>
                    )}
                  </a>
                );
              })}
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 px-3 py-2.5 text-sm text-muted">
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-navy" aria-hidden />
              Searching people, texts and documents…
            </div>
          )}
          {!loading && groups.length === 0 && <div className="px-3 py-6 text-center text-sm text-muted">No matches for “{term}”</div>}
        </div>
      )}
    </div>
  );
}
