"use client";

/**
 * The admin shell copied from the THC admin's src/app/admin/nav.tsx: a slim white rail on desktop (hover
 * a page for its sections), and on phones a menu button in each page's header. Every page uses the same
 * <PageHeader>: pages copied from THC draw it themselves (with their tools); Highlander's own pages get
 * it from the layout (wrapped in <ShellHeader>).
 */

import { GlobalSearch } from "./GlobalSearch";
import { ESIGN_PAGES, esignPageFor } from "./agreements/_ui/esign-header";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState, useTransition } from "react";
import { subTab } from "./_ui/look";
import { HubLogo, HubMark } from "./_ui/brand";

export { HubMark };
import { BOARD_VIEWS, BOARDS, boardHref } from "@/lib/hub/boards";
import { Icon, NAV_ITEMS, navItemsFor, type NavItem, type NavKey } from "./nav-items";

/** Dashboard, Inbox, List, Pipeline, E-Sign, Search, Dialer, Tasks, Marketing, Revenue, Settings. */
export const PAGES = NAV_ITEMS;
export type AdminPage = NavKey;

/** Open state for a popover that closes on outside click or Escape. */
export function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  return { open, setOpen, ref };
}

const panel =
  "animate-menu-in absolute top-full z-50 mt-2 rounded-xl border border-line bg-white p-1.5 text-ink shadow-[0_20px_50px_-12px_rgba(17,17,16,0.25)]";
const item = (on: boolean) =>
  `group flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm transition-colors ${
    on ? "bg-navy/[0.08] text-navy" : "text-ink/80 hover:bg-canvas hover:text-ink"
  }`;
/** Small icon tile in a menu row. */
const badge = (on: boolean) =>
  `flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
    on ? "bg-navy/10 text-navy" : "bg-canvas text-muted group-hover:text-ink"
  }`;

/** The nav page for a URL (longest match wins). */
export const pageFor = (path: string): NavItem | undefined =>
  [...PAGES].sort((a, b) => b.href.length - a.href.length).find((p) => path === p.href || path.startsWith(p.href + "/"));

/**
 * Menu button (phones) and page title — the left side of every admin header.
 * `compact` is kept for callers; the title always shows.
 */
export function AdminNav({ active, title, role }: { active?: AdminPage; title?: string; compact?: boolean; role?: string }) {
  const { open, setOpen, ref } = usePopover();
  const page = PAGES.find((p) => p.key === active);

  return (
    <div ref={ref} className="relative flex min-w-0 items-center gap-1.5">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Menu"
        aria-expanded={open}
        className={`-ml-1.5 grid h-10 w-10 shrink-0 place-items-center rounded-lg text-ink/70 transition-colors hover:bg-canvas hover:text-ink lg:hidden ${open ? "bg-canvas text-ink" : ""}`}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
          <path className={`origin-center [transform-box:fill-box] transition-transform duration-200 ${open ? "translate-y-[5px] rotate-45" : ""}`} d="M4 7h16" />
          <path className={`transition-opacity duration-150 ${open ? "opacity-0" : ""}`} d="M4 12h16" />
          <path className={`origin-center [transform-box:fill-box] transition-transform duration-200 ${open ? "-translate-y-[5px] -rotate-45" : ""}`} d="M4 17h16" />
        </svg>
      </button>
      <h1 className="truncate text-[15px] font-semibold tracking-tight text-ink">{title ?? page?.label}</h1>

      {open && (
        <nav className={`${panel} left-0 w-64`} aria-label="Admin navigation">
          <div className="mb-1 border-b border-line px-2 pb-2.5 pt-1.5">
            <HubLogo className="h-7 w-auto" />
          </div>
          {navItemsFor(role).map((p) => {
            const on = p.key === active;
            const link = (
              <Link key={p.key} href={p.href} onClick={() => setOpen(false)} aria-current={on ? "page" : undefined} className={item(on)}>
                <span className={badge(on)}>
                  <Icon size={17}>{p.icon}</Icon>
                </span>
                <span className="font-medium">{p.label}</span>
                {on && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand-light" />}
              </Link>
            );
            // The current page's sections (E-Sign's pages, the boards …) under it, since phones have no hover.
            // Inbox on a phone is the one all-boards inbox, so no boards under it.
            const subs = on && p.key !== "inbox" ? SUBMENUS[p.key]?.items : undefined;
            return subs ? (
              <div key={p.key}>
                {link}
                <div className="mb-1 ml-11 flex flex-col">
                  {subs.map((s) => (
                    <Link key={s.key} href={s.href} onClick={() => setOpen(false)} className="rounded-md px-2 py-1.5 text-sm text-ink/75 hover:bg-canvas hover:text-ink">
                      {s.label}
                    </Link>
                  ))}
                </div>
              </div>
            ) : (
              link
            );
          })}
        </nav>
      )}
    </div>
  );
}

/** A header icon button (bell, tasks, calendar, refresh …). */
export const headerIconBtn =
  "relative grid h-8 w-8 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-canvas hover:text-ink disabled:opacity-60";

/**
 * The one admin page header: white, 56px, hairline under it. Title on the left (with the menu button on
 * phones), the page's tools on the right. `tabs` (a <SubTabs> row) sits right under it.
 */
export function PageHeader({
  active,
  title,
  role,
  tools,
  tabs,
  className = "",
}: {
  active?: AdminPage;
  title?: string;
  role?: string;
  tools?: React.ReactNode;
  tabs?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={`sticky top-0 z-40 shrink-0 border-b border-line bg-white text-ink ${className}`}>
      <div className="flex h-14 items-center gap-2 px-4 sm:px-6 lg:px-8">
        <AdminNav active={active} title={title} role={role} />
        {role !== "caller" && (
          <div className="mx-6 hidden min-w-0 flex-1 justify-center lg:flex">
            <GlobalSearch />
          </div>
        )}
        <div className="ml-auto flex min-w-0 items-center gap-1">{tools}</div>
      </div>
      {tabs}
    </header>
  );
}

/** Sub-tabs inside a PageHeader: active is ink with a navy underline. */
export function SubTabs({ label, items, right }: { label: string; items: { key: string; label: React.ReactNode; href: string; on: boolean }[]; right?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-4 sm:px-6 lg:px-8">
      <nav aria-label={label} className="-mb-px flex min-w-0 flex-1 gap-6 overflow-x-auto [scrollbar-width:none]">
        {items.map((t) => (
          <Link key={t.key} href={t.href} aria-current={t.on ? "page" : undefined} className={subTab(t.on)}>
            {t.label}
          </Link>
        ))}
      </nav>
      {right}
    </div>
  );
}

/** Re-renders the current page with fresh server data. */
export function RefreshButton({ title = "Refresh" }: { title?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" onClick={() => start(() => router.refresh())} disabled={pending} title={title} aria-label="Refresh" className={headerIconBtn}>
      <svg viewBox="0 0 24 24" className={`h-4 w-4 ${pending ? "animate-spin" : ""}`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M21 12a9 9 0 1 1-2.64-6.36" />
        <path d="M21 3v6h-6" />
      </svg>
    </button>
  );
}

type Sub = { key: string; label: string; href: string };

/** Pop-out sections in the desktop rail, and which one the current URL is on. */
const SUBMENUS: Partial<Record<AdminPage, { items: readonly Sub[]; current: (path: string, q: URLSearchParams) => string }>> = {
  // Inbox, List and Pipeline: each pops out the four boards, opening that board on the same page.
  ...Object.fromEntries(
    BOARD_VIEWS.map((view) => [
      view,
      {
        items: BOARDS.map((b) => ({ key: b.key, label: b.label, href: boardHref(view, b.key) })),
        current: (path: string) => BOARDS.find((b) => path.startsWith(boardHref(view, b.key)))?.key ?? "sellers",
      },
    ]),
  ),
  // E-Sign's pages pop out from the rail; each is its own page.
  sign: {
    items: ESIGN_PAGES,
    current: (path: string) => esignPageFor(path),
  },
  marketing: {
    items: [
      { key: "email", label: "Email Marketing", href: "/admin/marketing" },
      { key: "signups", label: "Website signups", href: "/admin/marketing/signups" },
      { key: "homes", label: "Home alerts", href: "/admin/marketing/homes" },
    ],
    current: (path) => (path.startsWith("/admin/marketing/signups") ? "signups" : path.startsWith("/admin/marketing/homes") ? "homes" : "email"),
  },
};

function Flyout({ page, on, onGo }: { page: NavItem; on: boolean; onGo: (e: React.MouseEvent, href: string) => void }) {
  const q = useSearchParams();
  const path = usePathname();
  const menu = SUBMENUS[page.key];
  if (!menu) return null;
  const current = on ? menu.current(path, q) : null;
  return (
    <div className="pointer-events-none invisible absolute left-full top-0 z-50 pl-2 opacity-0 transition-opacity duration-150 group-hover:pointer-events-auto group-hover:visible group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:visible group-focus-within:opacity-100">
      <div className="w-56 rounded-xl border border-line bg-white p-1.5 text-ink shadow-[0_20px_50px_-12px_rgba(17,17,16,0.25)]">
        <div className="px-2.5 pb-1 pt-1.5 text-xs font-medium text-muted">{page.label}</div>
        {menu.items.map((t) => (
          <Link
            key={t.key}
            href={t.href}
            onClick={(e) => onGo(e, t.href)}
            aria-current={current === t.key ? "page" : undefined}
            className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors ${
              current === t.key ? "bg-navy/[0.08] font-medium text-navy" : "text-ink/80 hover:bg-canvas hover:text-ink"
            }`}
          >
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${current === t.key ? "bg-navy" : "bg-ink/20"}`} />
            {t.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

/** Calls `onDone` whenever the URL (path or query) changes: the navigation landed. */
function NavDone({ onDone }: { onDone: () => void }) {
  const path = usePathname();
  const q = useSearchParams().toString();
  useEffect(() => onDone(), [path, q, onDone]);
  return null;
}

/**
 * Desktop rail + page-change bar around every admin page. Callers only see Dialer.
 * `current` lights a rail item when the URL can't say which (the dev-only /playground).
 */
export function AdminShell({ children, role, current }: { children: React.ReactNode; role?: string; current?: AdminPage }) {
  const path = usePathname();
  // The item tapped lights up and a thin bar runs at the top until the next page arrives.
  const [pending, setPending] = useState<AdminPage | null>(null);
  const done = useCallback(() => setPending(null), []);
  const active = pending ?? current ?? pageFor(path)?.key;
  const go = (key: AdminPage) => (e: React.MouseEvent, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    if (href === window.location.pathname + window.location.search) return;
    setPending(key);
  };
  const items = navItemsFor(role);
  const railItem = (on: boolean) =>
    `flex w-full flex-col items-center gap-1 rounded-lg py-2 text-[10.5px] font-medium leading-none transition-colors ${
      on ? "bg-navy/[0.08] text-navy" : "text-muted hover:bg-canvas hover:text-ink"
    }`;
  const settings = items.find((p) => p.key === "settings");
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-[70] hidden w-[var(--rail-w)] flex-col items-center border-r border-line bg-white pb-4 text-ink lg:flex">
        <Link href={role === "caller" ? "/admin/dialer" : "/admin/dashboard"} aria-label="Highlander REI home" className="flex h-14 shrink-0 items-center">
          <HubMark className="h-9 w-9" />
        </Link>
        <span className="mb-5 h-px w-full bg-line" />
        <nav className="flex w-full flex-1 flex-col items-center gap-0.5 px-1.5" aria-label="Admin navigation">
          {items
            .filter((p) => p.key !== "settings")
            .map((p) => {
              const on = p.key === active;
              return (
                <div key={p.key} className="group relative w-full">
                  <Link href={p.href} onClick={(e) => go(p.key)(e, p.href)} aria-current={on ? "page" : undefined} className={railItem(on)}>
                    <Icon size={15}>
                      {p.icon}
                    </Icon>
                    {p.label}
                  </Link>
                  <Suspense>
                    <Flyout page={p} on={on} onGo={go(p.key)} />
                  </Suspense>
                </div>
              );
            })}
        </nav>
        {/* Settings pinned to the bottom of the rail. */}
        {settings && (
          <div className="w-full border-t border-line px-1.5 pt-2">
            <Link
              href={settings.href}
              onClick={(e) => go("settings")(e, settings.href)}
              aria-current={active === "settings" ? "page" : undefined}
              className={railItem(active === "settings")}
            >
              <Icon size={15}>
                {settings.icon}
              </Icon>
              Settings
            </Link>
          </div>
        )}
      </aside>
      <Suspense>
        <NavDone onDone={done} />
      </Suspense>
      {pending && (
        <div className="fixed inset-x-0 top-0 z-[80] h-0.5 overflow-hidden lg:left-[var(--rail-w)]" aria-hidden>
          <div className="animate-nav-bar h-full w-1/3 bg-navy" />
        </div>
      )}
      <div className="admin-shell lg:pl-[var(--rail-w)]">{children}</div>
    </>
  );
}

/** The layout's Highlander header, left off on pages that draw their own (NavItem.ownHeader). */
export function ShellHeader({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return pageFor(path)?.ownHeader ? null : <>{children}</>;
}
