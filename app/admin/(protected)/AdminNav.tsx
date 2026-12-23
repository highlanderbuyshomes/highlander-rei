"use client";

import { usePathname } from "next/navigation";
import { Icon, activeNavItem } from "./nav-items";
import { PageHeader, RefreshButton, usePopover } from "./hub-nav";

export { RefreshButton };

/** Pages that aren't in the menu still get a title: /admin/offers/new → "Offers". */
const titleFromPath = (path: string) => {
  const seg = path.replace(/^\/admin\/?/, "").split("/")[0] ?? "";
  return seg ? seg.charAt(0).toUpperCase() + seg.slice(1).replace(/-/g, " ") : "Admin";
};

/** The layout's header for Highlander's own pages (Search, E-Sign, Settings …): the same <PageHeader> hub pages draw. */
export function LayoutHeader({ role, logoutAction, title }: { role?: string; logoutAction: () => Promise<void>; title?: string }) {
  const pathname = usePathname();
  const current = activeNavItem(pathname);
  return (
    <PageHeader
      active={current?.key}
      title={title ?? current?.label ?? titleFromPath(pathname)}
      role={role}
      tools={
        <>
          <RefreshButton />
          <ProfileMenu logoutAction={logoutAction} role={role} />
        </>
      }
    />
  );
}

export function ProfileMenu({ logoutAction, role }: { logoutAction: () => Promise<void>; role?: string }) {
  const { open, setOpen, ref } = usePopover();
  return (
    <div ref={ref} className="relative ml-1">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Account"
        className={`grid h-9 w-9 place-items-center rounded-full transition-colors hover:bg-canvas ${open ? "bg-canvas" : ""}`}
      >
        <span className="grid h-8 w-8 place-items-center rounded-full bg-navy/10 text-[11px] font-semibold text-navy">HL</span>
      </button>
      {open && (
        <div className="animate-menu-in absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-line bg-white p-1.5 text-ink shadow-[0_20px_50px_-12px_rgba(17,17,16,0.25)] [transform-origin:top_right]">
          <div className="px-2.5 pb-2 pt-1.5">
            <div className="text-xs text-muted">Signed in as</div>
            <div className="text-sm font-semibold">{role === "caller" ? "Caller" : "Admin"}</div>
          </div>
          <div className="mx-1 mb-1 h-px bg-line" />
          <form action={logoutAction}>
            <button type="submit" className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-ink/80 transition-colors hover:bg-canvas hover:text-ink">
              <Icon size={17}>
                <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
                <path d="M10 17l-5-5 5-5M5 12h11" />
              </Icon>
              Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
