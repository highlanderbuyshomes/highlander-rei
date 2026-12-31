"use client";

import { useRef, useState } from "react";

/**
 * A swipeable row of listing photos that only keeps the photo on screen and its neighbours in the page.
 * MLS photos come full size (2048 px); a phone that holds hundreds of them decoded runs out of memory and
 * Safari reloads the tab, so photos further along are blank slots until the buyer swipes toward them.
 */
export default function Gallery({ photos, alt, eager, variant }: { photos: string[]; alt: string; eager?: boolean; variant: "card" | "hero" }) {
  const [at, setAt] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const n = photos.length;
  const hero = variant === "hero";
  const go = (k: number) => strip.current?.scrollTo({ left: Math.max(0, Math.min(n - 1, k)) * strip.current.clientWidth, behavior: "smooth" });
  if (!n) {
    return <div className="grid h-full w-full place-items-center bg-[#ebe8e2] text-[12px] uppercase tracking-[0.14em] text-[#1a1a1a]/40">Photos coming soon</div>;
  }
  return (
    <div className={`relative h-full w-full overflow-hidden ${hero ? "bg-[#1a1a1a]" : "bg-[#ebe8e2]"}`}>
      {hero && (
        // A photo that isn't 3:2 sits on a blurred copy of itself rather than on bars. Only the one on screen.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photos[at]} alt="" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-2xl" />
      )}
      <div
        ref={strip}
        className="relative flex h-full w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none]"
        onScroll={(e) => {
          const next = Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth);
          if (next !== at) setAt(next);
        }}
      >
        {photos.map((src, k) =>
          Math.abs(k - at) <= 1 ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={src}
              src={src}
              alt={k === 0 ? alt : `${alt}, photo ${k + 1}`}
              loading={k === 0 && eager ? "eager" : "lazy"}
              decoding="async"
              draggable={false}
              // The listing page shows the whole photo (MLS watermark included) on a soft mat; cards fill their frame.
              className={`h-full w-full shrink-0 snap-center ${hero ? "object-contain" : "object-cover"}`}
            />
          ) : (
            <div key={src} className="h-full w-full shrink-0 snap-center" aria-hidden />
          ),
        )}
      </div>
      {n > 1 && variant === "card" && (
        <div className="pointer-events-none absolute bottom-2.5 left-1/2 flex -translate-x-1/2 gap-1">
          {photos.map((src, k) => <span key={src} className={`h-1.5 rounded-full bg-white transition-all ${k === at ? "w-4 opacity-100" : "w-1.5 opacity-60"}`} />)}
        </div>
      )}
      {n > 1 && hero && (
        <>
          {/* Arrows for a mouse; phones swipe. */}
          <button type="button" aria-label="Previous photo" onClick={() => go(at - 1)} disabled={at === 0} className="absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#1a1a1a] shadow-md transition hover:bg-white disabled:opacity-0 sm:grid">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
          </button>
          <button type="button" aria-label="Next photo" onClick={() => go(at + 1)} disabled={at === n - 1} className="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#1a1a1a] shadow-md transition hover:bg-white disabled:opacity-0 sm:grid">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6" /></svg>
          </button>
        </>
      )}
      {n > 1 && hero && (
        <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-[#111111]/70 px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-white">
          {at + 1} / {n}
        </span>
      )}
    </div>
  );
}
