"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { ListingFacts } from "@/lib/homes/search";
import { factsLine, isNew, marketLine } from "@/lib/homes/format";
import { homeEvent } from "../actions";
import Gallery from "../Gallery";
import OptInSheet from "../OptInSheet";
import ShareButton from "../ShareButton";

// Homes shown per batch: the rest come in as the buyer scrolls (a phone can't hold 160 cards of photos).
const BATCH = 18;

/** A card's listing without the long description and map pin (160 homes of remarks made the page slow). */
export type FeedHome = Omit<ListingFacts, "remarks" | "latitude" | "longitude"> & { photos: string[] };

type Tab = "all" | "saved" | "passed";
type Sort = "new" | "low" | "high";

/** How long a card takes to swipe off (keep in step with the card's duration class). */
const SWIPE_MS = 380;
type Kind = "save" | "unsave" | "pass" | "unpass";

const money = (n: number | null) => (n == null ? "" : `$${Math.round(n).toLocaleString("en-US")}`);

export function HeartIcon({ on }: { on: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill={on ? "#4bb9d4" : "none"} stroke={on ? "#4bb9d4" : "currentColor"} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z" />
    </svg>
  );
}

/** "Not for me". */
export function XIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

const SORTS: { key: Sort; label: string; short: string }[] = [
  { key: "new", label: "Newest listings", short: "Newest" },
  { key: "low", label: "Price: low to high", short: "Price: low" },
  { key: "high", label: "Price: high to low", short: "Price: high" },
];

/** "Sort: Newest ▾" that opens a short menu (a native select reads as a form field here). */
function SortMenu({ value, onChange }: { value: Sort; onChange: (v: Sort) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const current = SORTS.find((x) => x.key === value) ?? SORTS[0];
  return (
    <div ref={box} className="relative mb-2.5 shrink-0">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 items-center gap-2 rounded-full border border-[#1a1a1a]/15 bg-[#fafaf8] pl-3.5 pr-3 text-[12px] text-[#1a1a1a] transition hover:border-[#1a1a1a]/35"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M3 6h18M6 12h12M10 18h4" /></svg>
        <span className="hidden text-[#1a1a1a]/50 sm:inline">Sort:</span> {current.short}
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`transition ${open ? "rotate-180" : ""}`}><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && (
        <ul role="listbox" aria-label="Sort homes" className="absolute right-0 top-11 z-30 w-56 overflow-hidden rounded-[6px] border border-[#1a1a1a]/10 bg-white py-1.5 shadow-[0_18px_40px_-18px_rgba(10,14,26,0.45)]">
          {SORTS.map((o) => (
            <li key={o.key} role="option" aria-selected={o.key === value}>
              <button
                type="button"
                onClick={() => { onChange(o.key); setOpen(false); }}
                className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-[14px] transition hover:bg-[#f4f2ee] ${o.key === value ? "text-[#1a1a1a]" : "text-[#1a1a1a]/70"}`}
              >
                {o.label}
                {o.key === value && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#4bb9d4" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5" /></svg>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function HomeFeed({ token, preview, homes, initialSaved, initialPassed, optedIn: wasIn, agentFirst }: { token: string; preview: boolean; homes: FeedHome[]; initialSaved: string[]; initialPassed: string[]; optedIn: boolean; agentFirst: string }) {
  const [saved, setSaved] = useState(initialSaved);
  const [passed, setPassed] = useState(initialPassed);
  const [tab, setTab] = useState<Tab>("all");
  const [sort, setSort] = useState<Sort>("new");
  const [, start] = useTransition();
  const [limit, setLimit] = useState(BATCH);
  const more = useRef<HTMLDivElement>(null);
  // Swipe motion: a passed card flies off left; a hearted one swipes right (and springs back if it stays in the tab).
  const [leaving, setLeaving] = useState<Record<string, "left" | "right">>({});
  // The first heart or "Not for me" asks for name, phone and email; the tap waits and goes through after.
  const [optedIn, setOptedIn] = useState(wasIn);
  const [asking, setAsking] = useState<{ mls: string; kind: Kind } | null>(null);

  useEffect(() => {
    if (!preview) void homeEvent(token, "page", "open");
  }, [token, preview]);
  const q = preview ? "?preview=1" : "";

  const tap = (mls: string, kind: Kind) => {
    if (leaving[mls]) return;
    if (!preview && !optedIn) return setAsking({ mls, kind });
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return act(mls, kind);
    const right = kind === "save" || kind === "unpass";
    // Leaves this tab once the tap lands? (A heart moves the home from For you to Saved.)
    const leaves = tab === "all" ? kind === "save" || kind === "pass" : tab === "saved" ? kind === "unsave" || kind === "pass" : kind === "unpass" || kind === "save";
    if (!leaves) return act(mls, kind);
    setLeaving((l) => ({ ...l, [mls]: right ? "right" : "left" }));
    setTimeout(() => {
      act(mls, kind);
      setLeaving((l) => {
        const rest = { ...l };
        delete rest[mls];
        return rest;
      });
    }, SWIPE_MS);
  };

  const tapAfter = (mls: string, kind: Kind, r: { saved: string[]; passed: string[] }) => {
    if ((kind === "save" && r.saved.includes(mls)) || (kind === "pass" && r.passed.includes(mls))) return;
    act(mls, kind);
  };

  const act = (mls: string, kind: Kind) => {
    // Show it at once; the server answer settles it.
    if (kind === "save") { setSaved((s) => [...s.filter((m) => m !== mls), mls]); setPassed((p) => p.filter((m) => m !== mls)); }
    if (kind === "unsave") setSaved((s) => s.filter((m) => m !== mls));
    if (kind === "pass") { setPassed((p) => [...p.filter((m) => m !== mls), mls]); setSaved((s) => s.filter((m) => m !== mls)); }
    if (kind === "unpass") setPassed((p) => p.filter((m) => m !== mls));
    if (preview) return;
    start(async () => {
      const r = await homeEvent(token, mls, kind);
      if (r && "optIn" in r) {
        setOptedIn(false);
        return setAsking({ mls, kind });
      }
      if (r) { setSaved(r.saved); setPassed(r.passed); }
    });
  };

  const shown = useMemo(() => {
    const list = homes.filter((h) => (tab === "saved" ? saved.includes(h.mls) : tab === "passed" ? passed.includes(h.mls) : !passed.includes(h.mls) && !saved.includes(h.mls)));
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

  const count = { all: homes.filter((h) => !passed.includes(h.mls) && !saved.includes(h.mls)).length, saved: homes.filter((h) => saved.includes(h.mls)).length, passed: homes.filter((h) => passed.includes(h.mls)).length };
  const tabs: [Tab, string][] = [["all", "For you"], ["saved", "Saved"], ["passed", "Passed"]];

  return (
    <section className="overflow-x-clip">
      <div className="sticky top-16 z-20 -mx-4 flex items-end gap-3 border-b border-[#e5e2dc] bg-[#fafaf8]/95 px-4 backdrop-blur sm:top-20 sm:-mx-6 sm:px-6">
        <div className="flex flex-1 gap-6">
          {tabs.map(([k, label]) => (
            <button key={k} type="button" onClick={() => { setTab(k); setLimit(BATCH); }} className={`-mb-px border-b-2 py-4 text-[11px] uppercase tracking-[0.16em] transition ${tab === k ? "border-[#1a1a1a] text-[#1a1a1a]" : "border-transparent text-[#1a1a1a]/45"}`}>
              {label} <span className="text-[#4bb9d4]">{count[k]}</span>
            </button>
          ))}
        </div>
        <SortMenu value={sort} onChange={(v) => { setSort(v); setLimit(BATCH); }} />
      </div>

      {shown.length === 0 ? (
        <div className="mt-8 border border-[#e5e2dc] bg-[#f4f2ee] px-6 py-14 text-center">
          <div className="[font-family:var(--font-sc-serif)] text-[28px]">{tab === "saved" ? "No saved homes yet" : tab === "passed" ? "Nothing passed on" : count.saved + count.passed ? "You're all caught up" : "No homes match right now"}</div>
          <p className="mt-2 text-[14px] text-[#1a1a1a]/60">{tab === "all" ? `${count.saved ? "Your hearted homes are in Saved. " : ""}New listings show up here, and ${agentFirst} will email you when they do.` : "Tap the heart on a home to keep it here."}</p>
        </div>
      ) : (
        <div className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {shown.slice(0, limit).map((h, idx) => {
            const listed = marketLine(h);
            const isSaved = saved.includes(h.mls);
            const isPassed = passed.includes(h.mls);
            const out = leaving[h.mls];
            return (
              <article
                key={h.mls}
                className={`group bg-transparent transition-[translate,rotate,opacity] duration-[380ms] ease-in ${
                  out === "right" ? "pointer-events-none translate-x-[115%] rotate-[14deg] opacity-0" : out === "left" ? "pointer-events-none -translate-x-[115%] -rotate-[14deg] opacity-0" : ""
                }`}
              >
                <div className="relative">
                  <a href={`/homes/${token}/${encodeURIComponent(h.mls)}${q}`} aria-label={`${h.address}, ${money(h.price)}`}>
                    <div className="aspect-[4/3] w-full"><Gallery photos={h.photos} alt={h.address} eager={idx < 2} variant="card" /></div>
                  </a>
                  <div className="pointer-events-none absolute left-3 top-3 flex gap-1.5">
                    {h.status === "Coming Soon" ? (
                      <span className="bg-[#0a0e1a] px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-white">Coming soon</span>
                    ) : isNew(h) ? (
                      <span className="bg-[#4bb9d4] px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-[#0a0e1a]">New</span>
                    ) : null}
                  </div>
                  <div className="absolute right-3 top-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => tap(h.mls, isPassed ? "unpass" : "pass")}
                      aria-label={isPassed ? "Bring this home back" : "Not for me"}
                      title={isPassed ? "Bring back" : "Not for me"}
                      aria-pressed={isPassed}
                      className={`grid h-11 w-11 place-items-center active:scale-90 ${isPassed ? "bg-[#1a1a1a] text-white" : "bg-[#fafaf8]/95 text-[#1a1a1a]"}`}
                    >
                      <XIcon />
                    </button>
                    <button
                      type="button"
                      onClick={() => tap(h.mls, isSaved ? "unsave" : "save")}
                      aria-label={isSaved ? "Remove from saved" : "Save this home"}
                      title={isSaved ? "Saved" : "Save"}
                      aria-pressed={isSaved}
                      className="grid h-11 w-11 place-items-center bg-[#fafaf8]/95 text-[#1a1a1a] active:scale-90"
                    >
                      <HeartIcon on={isSaved} />
                    </button>
                  </div>
                </div>
                <div className="relative">
                <a href={`/homes/${token}/${encodeURIComponent(h.mls)}${q}`} className="block pt-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="[font-family:var(--font-sc-serif)] text-[30px] leading-none">{money(h.price)}</div>
                    {listed && <div className="shrink-0 text-[11px] uppercase tracking-[0.12em] text-[#1a1a1a]/50">{listed}</div>}
                  </div>
                  <div className="mt-2.5 pr-10 text-[15px] text-[#1a1a1a]">{factsLine(h)}</div>
                  <div className="mt-1 truncate pr-10 text-[14px] text-[#1a1a1a]/60">{h.address}, {h.city}</div>
                  {h.landLease && <div className="mt-1 text-[13px] text-[#1a1a1a]/70">Lot rent {h.lotRent ? `${money(h.lotRent)}/mo` : "applies"}</div>}
                </a>
                {/* Share sits just under the days on market (outside the link, so it doesn't open the home). */}
                <ShareButton token={token} mls={h.mls} address={`${h.address}, ${h.city}, AZ ${h.zip}`} preview={preview} className="absolute -right-2.5 top-[2.85rem]" />
                </div>
                {h.office && <div className="mt-3 truncate border-t border-[#e5e2dc] pt-2.5 text-[11px] text-[#1a1a1a]/45">Listed by {h.office}</div>}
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
      {asking && (
        <OptInSheet
          token={token}
          agentFirst={agentFirst}
          onClose={() => setAsking(null)}
          onDone={(r) => {
            const go = asking;
            setSaved(r.saved);
            setPassed(r.passed);
            setOptedIn(true);
            setAsking(null);
            // The list may now be this person's own: run the tap against it.
            requestAnimationFrame(() => tapAfter(go.mls, go.kind, r));
          }}
        />
      )}
    </section>
  );
}
