import type { AgentBrand } from "@/lib/homes/portal";

// Steven Culebro's header and footer for buyers' home pages.

const tel = (p: string) => p.replace(/[^\d+]/g, "");

export function BrandHeader({ brand, back }: { brand: AgentBrand; back?: { href: string; label: string } }) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#e6e0d6] bg-[#f5f2ec]/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
        {back ? (
          <a href={back.href} className="-ml-1 flex items-center gap-1 rounded-full px-2 py-1.5 text-sm font-medium text-[#1b2a41] active:bg-black/5">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
            {back.label}
          </a>
        ) : (
          <div className="min-w-0">
            <div className="truncate font-serif text-[17px] tracking-[0.18em] text-[#1b2a41]">STEVEN CULEBRO</div>
            <div className="truncate text-[10px] tracking-[0.16em] text-[#a8834f]">REALTOR®{brand.brokerage ? ` · ${brand.brokerage.toUpperCase()}` : ""}</div>
          </div>
        )}
        {brand.phone && (
          <div className="flex shrink-0 items-center gap-2">
            <a href={`sms:${tel(brand.phone)}`} aria-label={`Text ${brand.first}`} className="grid h-10 w-10 place-items-center rounded-full border border-[#e6e0d6] bg-white text-[#1b2a41] active:scale-95">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" /></svg>
            </a>
            <a href={`tel:${tel(brand.phone)}`} aria-label={`Call ${brand.first}`} className="grid h-10 w-10 place-items-center rounded-full bg-[#1b2a41] text-white active:scale-95">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z" /></svg>
            </a>
          </div>
        )}
      </div>
    </header>
  );
}

export function BrandFooter({ brand }: { brand: AgentBrand }) {
  return (
    <footer className="mx-auto max-w-5xl px-4 pb-28 pt-10 text-[11px] leading-relaxed text-[#6b6f76]">
      <div className="mb-3 flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-full bg-[#1b2a41] font-serif text-sm tracking-wider text-white">{brand.initials}</div>
        <div className="text-[13px] leading-snug text-[#1b2a41]">
          <div className="font-semibold">{brand.name}</div>
          <div className="text-[#6b6f76]">REALTOR®{brand.brokerage ? ` · ${brand.brokerage}` : ""}{brand.license ? ` · Lic. ${brand.license}` : ""}</div>
        </div>
      </div>
      Listing information is provided by the Arizona Regional Multiple Listing Service (ARMLS) and is deemed reliable but not guaranteed. Listings are
      shown with the listing brokerage named. Information should be verified independently. This page is private to you; please don&apos;t share the link.
    </footer>
  );
}

export function ContactBar({ brand, message }: { brand: AgentBrand; message: string }) {
  if (!brand.phone) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#e6e0d6] bg-white/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:hidden">
      <a href={`sms:${tel(brand.phone)}?&body=${encodeURIComponent(message)}`} className="flex h-12 items-center justify-center rounded-xl bg-[#1b2a41] text-[15px] font-semibold text-white active:scale-[0.99]">
        Text {brand.first} about a showing
      </a>
    </div>
  );
}
