"use client";

import { useState } from "react";

/**
 * A swipeable row of listing photos that only keeps the photo on screen and its neighbours in the page.
 * MLS photos come full size (2048 px); a phone that holds hundreds of them decoded runs out of memory and
 * Safari reloads the tab, so photos further along are blank slots until the buyer swipes toward them.
 */
export default function Gallery({ photos, alt, eager, variant }: { photos: string[]; alt: string; eager?: boolean; variant: "card" | "hero" }) {
  const [at, setAt] = useState(0);
  const n = photos.length;
  if (!n) {
    return <div className="grid h-full w-full place-items-center bg-[#ebe8e2] text-[12px] uppercase tracking-[0.14em] text-[#1a1a1a]/40">Photos coming soon</div>;
  }
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#ebe8e2]">
      <div
        className="flex h-full w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none]"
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
              className="h-full w-full shrink-0 snap-center object-cover"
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
      {n > 1 && variant === "hero" && (
        <span className="pointer-events-none absolute bottom-3 right-3 bg-[#111111]/75 px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-white">
          {at + 1} / {n} · swipe
        </span>
      )}
    </div>
  );
}
