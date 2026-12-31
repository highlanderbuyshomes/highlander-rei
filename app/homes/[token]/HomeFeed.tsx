"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { ListingFacts } from "@/lib/homes/search";
import { homeEvent } from "../actions";
import Gallery from "../Gallery";

// Homes shown per batch: the rest come in as the buyer scrolls (a phone can't hold 160 cards of photos).
const BATCH = 18;

/** Just what a card shows (remarks and the rest stay on the server: 160 homes of them made the page slow). */
export type FeedHome = Pick<ListingFacts, "mls" | "status" | "price" | "listDate" | "address" | "city" | "zip" | "beds" | "baths" | "sqft" | "office" | "dom"> & { photos: string[] };

type Tab = "all" | "saved" | "passed";
type Sort = "new" | "low" | "high";

const money = (n: number | null) => (n == null ? "" : `$${Math.round(n).toLocaleString("en-US")}`);
const daysSince = (iso: string | null) => (iso ? Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86_400_000)) : null);

export function HeartIcon({ on }: { on: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill={on ? "#4bb9d4" : "none"} stroke={on ? "#4bb9d4" : "currentColor"} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z" />
    </svg>
  );
}

export default function HomeFeed({ token, preview, homes, initialSaved, initialPassed, agentFirst }: { token: string; preview: boolean; homes: FeedHome[]; initialSaved: string[]; initialPassed: string[]; agentFirst: string }) {
  const [saved, setSaved] = useState(initialSaved);
  const [passed, setPassed] = useState(initialPassed);
  const [tab, setTab] = useState<Tab>("all");
  const [sort, setSort] = useState<Sort>("new");
  const [, start] = useTransition();
  const [limit, setLimit] = useState(BATCH);
  const more = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    const el = more.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => es[0]?.isIntersecting && setLimit((l) => l + BATCH), { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [limit, shown.length]);

  const count = { all: homes.filter((h) => !passed.includes(h.mls)).length, saved: homes.filter((h) => saved.includes(h.mls)).length, passed: homes.filter((h) => passed.includes(h.mls)).length };
  const tabs: [Tab, string][] = [["all", "For you"], ["saved", "Saved"], ["passed", "Passed"]];

  return (
    <section>
      <div className="sticky top-16 z-20 -mx-4 flex items-end gap-3 border-b border-[#e5e2dc] bg-[#fafaf8]/95 px-4 backdrop-blur sm:top-20 sm:-mx-6 sm:px-6">
        <div className="flex flex-1 gap-6">
          {tabs.map(([k, label]) => (
            <button key={k} type="button" onClick={() => { setTab(k); setLimit(BATCH); }} className={`-mb-px border-b-2 py-4 text-[11px] uppercase tracking-[0.16em] transition ${tab === k ? "border-[#1a1a1a] text-[#1a1a1a]" : "border-transparent text-[#1a1a1a]/45"}`}>
              {label} <span className="text-[#4bb9d4]">{count[k]}</span>
            </button>
          ))}
        </div>
        <select aria-label="Sort homes" value={sort} onChange={(e) => { setSort(e.target.value as Sort); setLimit(BATCH); }} className="mb-2.5 h-9 shrink-0 border border-[#1a1a1a]/15 bg-transparent px-2 text-[11px] uppercase tracking-[0.12em] text-[#1a1a1a]">
          <option value="new">Newest</option>
          <option value="low">Price ↑</option>
          <option value="high">Price ↓</option>
        </select>
      </div>

      {shown.length === 0 ? (
        <div className="mt-8 border border-[#e5e2dc] bg-[#f4f2ee] px-6 py-14 text-center">
          <div className="[font-family:var(--font-sc-serif)] text-[28px]">{tab === "saved" ? "No saved homes yet" : tab === "passed" ? "Nothing passed on" : "No homes match right now"}</div>
          <p className="mt-2 text-[14px] text-[#1a1a1a]/60">{tab === "all" ? `New listings show up here, and ${agentFirst} will email you when they do.` : "Tap the heart on a home to keep it here."}</p>
        </div>
      ) : (
        <div className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {shown.slice(0, limit).map((h, idx) => {
            const days = daysSince(h.listDate);
            const isSaved = saved.includes(h.mls);
            const isPassed = passed.includes(h.mls);
            return (
              <article key={h.mls} className="group bg-transparent">
                <div className="relative">
                  <a href={`/homes/${token}/${encodeURIComponent(h.mls)}${q}`} aria-label={`${h.address}, ${money(h.price)}`}>
                    <div className="aspect-[4/3] w-full"><Gallery photos={h.photos} alt={h.address} eager={idx < 2} variant="card" /></div>
                  </a>
                  <div className="pointer-events-none absolute left-3 top-3 flex gap-1.5">
                    {h.status === "Coming Soon" ? (
                      <span className="bg-[#0a0e1a] px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-white">Coming soon</span>
                    ) : days != null && days <= 3 ? (
                      <span className="bg-[#4bb9d4] px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-[#0a0e1a]">New</span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => act(h.mls, isSaved ? "unsave" : "save")}
                    aria-label={isSaved ? "Remove from saved" : "Save this home"}
                    aria-pressed={isSaved}
                    className="absolute right-3 top-3 grid h-11 w-11 place-items-center bg-[#fafaf8]/95 text-[#1a1a1a] active:scale-90"
                  >
                    <HeartIcon on={isSaved} />
                  </button>
                </div>
                <a href={`/homes/${token}/${encodeURIComponent(h.mls)}${q}`} className="block pt-4">
                  <div className="[font-family:var(--font-sc-serif)] text-[30px] leading-none">{money(h.price)}</div>
                  <div className="mt-2 text-[14px] text-[#1a1a1a]">
                    {[h.beds != null ? `${h.beds} bd` : null, h.baths != null ? `${h.baths} ba` : null, h.sqft ? `${h.sqft.toLocaleString("en-US")} sq ft` : null].filter(Boolean).join(" · ")}
                  </div>
                  <div className="mt-1 truncate text-[14px] text-[#1a1a1a]/55">{h.address}, {h.city}</div>
                </a>
                <div className="mt-3 flex items-center justify-between border-t border-[#e5e2dc] pt-2.5 text-[11px] text-[#1a1a1a]/45">
                  <span className="truncate">{[days != null ? (days === 0 ? "Listed today" : `${days} day${days === 1 ? "" : "s"} on market`) : null, h.office || null].filter(Boolean).join(" · ")}</span>
                  <button type="button" onClick={() => act(h.mls, isPassed ? "unpass" : "pass")} className="ml-3 shrink-0 py-1 uppercase tracking-[0.14em] text-[#1a1a1a]/60 active:text-[#1a1a1a]">
                    {isPassed ? "Undo" : "Not for me"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {shown.length > limit && (
        <div ref={more} className="mt-10 flex justify-center">
          <button type="button" onClick={() => setLimit((l) => l + BATCH)} className="h-12 border border-[#1a1a1a]/20 px-8 text-[12px] uppercase tracking-[0.16em] text-[#1a1a1a]">
            Show more homes · {shown.length - limit} left
          </button>
        </div>
      )}
    </section>
  );
}
