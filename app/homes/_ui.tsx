import type { AgentBrand } from "@/lib/homes/portal";

// Steven Culebro's header, footer and type for buyers' home pages, matched to stevenculebro.com:
// charcoal bar with the white SC + eXp marks, Cormorant Garamond headings, DM Sans text, teal labels.

export const SC_LOGO = process.env.HOMES_LOGO_URL || "https://stevenculebro.com/newlogo.png";
export const EXP_LOGO = "https://stevenculebro.com/exp-logo-white.svg";

const tel = (p: string) => p.replace(/[^\d+]/g, "");

/** "—— YOUR HOME SEARCH": the site's small teal section label. */
export function Eyebrow({ children, center }: { children: React.ReactNode; center?: boolean }) {
  return (
    <div className={`flex items-center gap-3 text-[11px] uppercase tracking-[0.18em] text-[#4bb9d4] ${center ? "justify-center" : ""}`}>
      <span className="h-px w-9 bg-[#4bb9d4]" />
      {children}
      {center && <span className="h-px w-9 bg-[#4bb9d4]" />}
    </div>
  );
}

function Marks({ brand }: { brand: AgentBrand }) {
  return (
    <a href="https://stevenculebro.com" target="_blank" rel="noopener noreferrer" className="flex shrink-0 items-center gap-3" aria-label={`${brand.name} Real Estate`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={SC_LOGO} alt={`${brand.name} Real Estate`} className="h-9 w-auto brightness-0 invert sm:h-11" />
      <span className="h-8 w-px bg-white/25 sm:h-10" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={EXP_LOGO} alt="eXp Realty" className="h-6 w-auto sm:h-8" />
    </a>
  );
}

export function BrandHeader({ brand, back }: { brand: AgentBrand; back?: { href: string; label: string } }) {
  return (
    <header className="sticky top-0 z-30 bg-[#222222]/95 text-white backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:h-20 sm:px-6">
        {back ? (
          <a href={back.href} className="-ml-1 flex items-center gap-1.5 px-1 py-2 text-[12px] uppercase tracking-[0.14em] text-white/90">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
            {back.label}
          </a>
        ) : (
          <Marks brand={brand} />
        )}
        {brand.phone && (
          <div className="flex shrink-0 items-center gap-2">
            <a href={`tel:${tel(brand.phone)}`} className="hidden text-[13px] tracking-[0.08em] text-white/85 sm:block">{brand.phone}</a>
            <a href={`sms:${tel(brand.phone)}`} aria-label={`Text ${brand.first}`} className="grid h-10 w-10 place-items-center border border-white/35 text-white active:bg-white/10 sm:ml-3">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" /></svg>
            </a>
            <a href={`tel:${tel(brand.phone)}`} aria-label={`Call ${brand.first}`} className="grid h-10 w-10 place-items-center bg-white text-[#1a1a1a] active:bg-white/90">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z" /></svg>
            </a>
          </div>
        )}
      </div>
    </header>
  );
}

export function BrandFooter({ brand }: { brand: AgentBrand }) {
  return (
    <footer className="mt-16 bg-[#111111] pb-28 text-white/60 sm:pb-12">
      <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
        <Marks brand={brand} />
        <div className="mt-6 text-[13px] leading-relaxed text-white/80">
          {brand.name}, REALTOR®{brand.brokerage ? ` · ${brand.brokerage}` : ""}{brand.license ? ` · Lic. ${brand.license}` : ""}
          {brand.phone ? <><br />{brand.phone}</> : null}
          {brand.email ? <><br />{brand.email}</> : null}
        </div>
        <p className="mt-6 max-w-3xl text-[11px] leading-relaxed">
          Listing information is provided by the Arizona Regional Multiple Listing Service (ARMLS) and is deemed reliable but not guaranteed. Each listing
          names its listing brokerage. Information should be verified independently. Sharing with someone? They&apos;ll add their own info to save homes.
        </p>
      </div>
    </footer>
  );
}

export function ContactBar({ brand, message }: { brand: AgentBrand; message: string }) {
  if (!brand.phone) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#e5e2dc] bg-[#fafaf8]/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:hidden">
      <a href={`sms:${tel(brand.phone)}?&body=${encodeURIComponent(message)}`} className="flex h-12 items-center justify-center bg-[#1a1a1a] text-[12px] uppercase tracking-[0.16em] text-white active:bg-black">
        Text {brand.first} about a showing
      </a>
    </div>
  );
}
