"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import type { ListingFacts } from "@/lib/homes/search";
import { homeEvent } from "../actions";

export type FeedHome = ListingFacts & { photos: string[] };

type Tab = "all" | "saved" | "passed";
type Sort = "new" | "low" | "high";

const money = (n: number | null) => (n == null ? "" : `$${Math.round(n).toLocaleString("en-US")}`);
const daysSince = (iso: string | null) => (iso ? Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86_400_000)) : null);

export function HeartIcon({ on }: { on: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill={on ? "#c2410c" : "none"} stroke={on ? "#c2410c" : "currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z" />
    </svg>
  );
}

function Photo({ home }: { home: FeedHome }) {
  const [i, setI] = useState(0);
  const n = home.photos.length;
  if (!n) return <div className="grid aspect-[4/3] w-full place-items-center bg-[#e9e3d8] text-sm text-[#8a8478]">Photos coming soon</div>;
  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#e9e3d8]">
      <div
        className="flex h-full w-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
        onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
      >
        {home.photos.map((src, k) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} src={src} alt={k === 0 ? home.address : ""} loading={k === 0 ? "eager" : "lazy"} className="h-full w-full shrink-0 snap-center object-cover" />
        ))}
      </div>
      {n > 1 && (
        <div className="pointer-events-none absolute bottom-2.5 left-1/2 flex -translate-x-1/2 gap-1">
          {home.photos.map((src, k) => <span key={src} className={`h-1.5 rounded-full bg-white transition-all ${k === i ? "w-4 opacity-100" : "w-1.5 opacity-60"}`} />)}
        </div>
      )}
    </div>
  );
}

export default function HomeFeed({ token, preview, homes, initialSaved, initialPassed, agentFirst }: { token: string; preview: boolean; homes: FeedHome[]; initialSaved: string[]; initialPassed: string[]; agentFirst: string }) {
  const [saved, setSaved] = useState(initialSaved);
  const [passed, setPassed] = useState(initialPassed);
  const [tab, setTab] = useState<Tab>("all");
  const [sort, setSort] = useState<Sort>("new");
  const [, start] = useTransition();

  useEffect(() => {
    if (!preview) void homeEvent(token, "page", "open");
  }, [token, preview]);
  const q = preview ? "?preview=1" : "";

  const act = (mls: string, kind: "save" | "unsave" | "pass" | "unpass") => {
    // Show it at once; the server answer settles it.
    if (kind === "save") { setSaved((s) => [...s.filter((m) => m !== mls), mls]); setPassed((p) => p.filter((m) => m !== mls)); }
    if (kind === "unsave") setSaved((s) => s.filter((m) => m !== mls));
    if (kind === "pass") { setPassed((p) => [...p.filter((m) => m !== mls), mls]); setSaved((s) => s.filter((m) => m !== mls)); }
    if (kind === "unpass") setPassed((p) => p.filter((m) => m !== mls));
    if (preview) return;
    start(async () => {
      const r = await homeEvent(token, mls, kind);
      if (r) { setSaved(r.saved); setPassed(r.passed); }
    });
  };

  const shown = useMemo(() => {
    const list = homes.filter((h) => (tab === "saved" ? saved.includes(h.mls) : tab === "passed" ? passed.includes(h.mls) : !passed.includes(h.mls)));
    const by = { new: (a: FeedHome, b: FeedHome) => (b.listDate ?? "").localeCompare(a.listDate ?? ""), low: (a: FeedHome, b: FeedHome) => (a.price ?? 0) - (b.price ?? 0), high: (a: FeedHome, b: FeedHome) => (b.price ?? 0) - (a.price ?? 0) }[sort];
    return [...list].sort(by);
  }, [homes, tab, sort, saved, passed]);

  const count = { all: homes.filter((h) => !passed.includes(h.mls)).length, saved: homes.filter((h) => saved.includes(h.mls)).length, passed: homes.filter((h) => passed.includes(h.mls)).length };
  const tabs: [Tab, string][] = [["all", "For you"], ["saved", "Saved"], ["passed", "Passed"]];

  return (
    <section className="mt-5">
      <div className="sticky top-14 z-20 -mx-4 flex items-center gap-2 bg-[#f5f2ec]/95 px-4 py-2.5 backdrop-blur">
        <div className="flex flex-1 rounded-xl bg-[#e9e3d8] p-1">
          {tabs.map(([k, label]) => (
            <button key={k} type="button" onClick={() => setTab(k)} className={`flex-1 rounded-lg px-2 py-2 text-[13px] font-semibold transition ${tab === k ? "bg-white text-[#1b2a41] shadow-sm" : "text-[#6b6f76]"}`}>
              {label} <span className="font-normal opacity-70">{count[k]}</span>
            </button>
          ))}
        </div>
        <select aria-label="Sort homes" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-10 shrink-0 rounded-xl border border-[#e6e0d6] bg-white px-2 text-[13px] font-medium text-[#1b2a41]">
          <option value="new">Newest</option>
          <option value="low">Price ↑</option>
          <option value="high">Price ↓</option>
        </select>
      </div>

      {shown.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-[#d9d1c3] bg-white/60 px-6 py-12 text-center">
          <div className="text-[17px] font-semibold">{tab === "saved" ? "No saved homes yet" : tab === "passed" ? "Nothing passed on" : "No homes match right now"}</div>
          <p className="mt-1 text-[14px] text-[#6b6f76]">{tab === "all" ? `New listings show up here, and ${agentFirst} will email you when they do.` : "Tap the heart on a home to keep it here."}</p>
        </div>
      ) : (
        <div className="mt-2 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((h) => {
            const days = daysSince(h.listDate);
            const isSaved = saved.includes(h.mls);
            const isPassed = passed.includes(h.mls);
            return (
              <article key={h.mls} className="overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(27,42,65,0.06),0_8px_24px_-12px_rgba(27,42,65,0.18)]">
                <div className="relative">
                  <a href={`/homes/${token}/${encodeURIComponent(h.mls)}${q}`} aria-label={`${h.address}, ${money(h.price)}`}>
                    <Photo home={h} />
                  </a>
                  <div className="pointer-events-none absolute left-3 top-3 flex gap-1.5">
                    {h.status === "Coming Soon" ? (
                      <span className="rounded-full bg-[#1b2a41] px-2.5 py-1 text-[11px] font-semibold text-white">Coming soon</span>
                    ) : days != null && days <= 3 ? (
                      <span className="rounded-full bg-[#a8834f] px-2.5 py-1 text-[11px] font-semibold text-white">New</span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => act(h.mls, isSaved ? "unsave" : "save")}
                    aria-label={isSaved ? "Remove from saved" : "Save this home"}
                    aria-pressed={isSaved}
                    className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full bg-white/95 text-[#1b2a41] shadow active:scale-90"
                  >
                    <HeartIcon on={isSaved} />
                  </button>
                </div>
                <a href={`/homes/${token}/${encodeURIComponent(h.mls)}${q}`} className="block px-4 pb-1 pt-3">
                  <div className="text-[22px] font-bold tracking-tight">{money(h.price)}</div>
                  <div className="mt-0.5 text-[15px] text-[#1b2a41]">
                    {[h.beds != null ? `${h.beds} bd` : null, h.baths != null ? `${h.baths} ba` : null, h.sqft ? `${h.sqft.toLocaleString("en-US")} sq ft` : null].filter(Boolean).join(" · ")}
                  </div>
                  <div className="mt-0.5 truncate text-[14px] text-[#6b6f76]">{h.address}, {h.city}</div>
                </a>
                <div className="flex items-center justify-between px-4 pb-3 pt-1 text-[12px] text-[#8a8f96]">
                  <span className="truncate">{[days != null ? (days === 0 ? "Listed today" : `${days} day${days === 1 ? "" : "s"} on market`) : null, h.office || null].filter(Boolean).join(" · ")}</span>
                  <button type="button" onClick={() => act(h.mls, isPassed ? "unpass" : "pass")} className="ml-3 shrink-0 rounded-full px-2 py-1 font-medium text-[#6b6f76] active:bg-black/5">
                    {isPassed ? "Undo" : "Not for me"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
