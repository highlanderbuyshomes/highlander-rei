"use client";

// Copied from the THC admin's src/app/admin/buyer-list/buyer-dialer.tsx (Pipeline › Buyers only).
// Buyer call session (single line): a pre-call brief (buyer brief + buy box) with Start Call, an in-call
// panel (timer, texts), then a Call Result step before the next buyer. Calls go out through LeadConnector
// (useCallLink: the contact opens in GHL, which rings from the GHL number with the browser's mic). THC's deal pitching (text/email a live deal) is left out: Highlander has no deal list here.

import { usePathname } from "next/navigation";
import { useBoard, useCallLink, type CallLink } from "./board-context";
import { CallFromMenu, CallFromPicker, useCallFrom } from "./call-chooser";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { DirectoryBuyer } from "@/lib/hub/buyer-directory";
import type { DialListing } from "@/lib/hub/dial-listing";
import Image from "next/image";
import type { GhlNote, GhlText } from "@/lib/hub/ghl";
import { ago, phone as fmtPhone } from "@/lib/hub/format";
import { loadContactCard } from "./actions";
import { dialerContext, dialerHistory, dialerNote, dialerNotes, dialerTags, dialerPeople, dialerText, logCall, removePerson, saveBuyBox, saveMainPerson, savePerson, setBuyerType } from "./dialer-actions";
import {
  callLabel,
  DEFAULT_OPTIONS,
  eligible,
  callBlocked,
  MEETING_MODES,
  OUTCOMES,
  PHONE_STATUSES,
  resultKind,
  type MeetingMode,
  buyBoxOf,
  buyerTypes,
  BUYER_TYPES,
  type BuyBox,
  type BuyerType,
  type CallLog,
  type OutcomeOption,
  type Person,
} from "./dialer-shared";

const first = (name: string) => name.trim().split(/\s+/)[0] || null;
const btn = "rounded-lg px-3 py-2 text-sm font-medium transition-colors disabled:opacity-40";
const list = (xs: (string | null | undefined)[]) => xs.filter(Boolean).join(", ");
const initialsOf = (s: string) =>
  s
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();

function Icon({ d, className = "h-4 w-4" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}
const PHONE_D =
  "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z";
const SPARK_D = "M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2 2M16 16l2 2M6 18l2-2M16 8l2-2";
const CHECK_D = "m5 12 5 5L20 7";
/** Hang-up handset, drawn level and centered (a rotated phone icon sits off-center). */
const HANGUP_D = "M2.5 14.5c5.2-5 13.8-5 19 0l-2.6 2.6a1 1 0 0 1-1.2.2l-2.6-1.3a1 1 0 0 1-.6-.9V13a11.6 11.6 0 0 0-5 0v2.1a1 1 0 0 1-.6.9l-2.6 1.3a1 1 0 0 1-1.2-.2Z";

const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, "0")).join(":");
};

const timeOf = (at: number) => new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
/** "Today", "Yesterday", "Mon, Dec 8" — the thread's day dividers. */
function dayLabel(at: number) {
  const d = new Date(at);
  const today = new Date();
  const y = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

/** Re-renders every second while `on` (the call timer). */
function useNow(on: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [on]);
  return now;
}

type Ctx = { stages: Record<string, { id: string; name: string }>; outcomes?: OutcomeOption[]; calendar?: boolean };
type Phase = "brief" | "call" | "result" | "done";


/** Picked buyers → one buyer at a time: brief → call → result → next. */
/** `sampleTexts`: a made-up thread for design previews only (the real one loads from GHL). */
/**
 * `single`: one buyer called straight from their card (the Call button), not a dialer session.
 * Opens on the call itself, in a smaller window that leaves the page in view.
 */
/**
 * `listings`: by record id or GHL contact id, what each contact is being called about (Deal Search listings,
 * an uploaded row's property). `recentDays`: skip anyone called within that many days (0: nobody skipped).
 */
export function BuyerDialer({
  buyers,
  onClose,
  sampleTexts,
  single,
  listings,
  recentDays = DEFAULT_OPTIONS.recentDays,
}: {
  buyers: DirectoryBuyer[];
  onClose: () => void;
  sampleTexts?: GhlText[];
  single?: boolean;
  listings?: Record<string, DialListing[]>;
  recentDays?: number;
}) {
  const board = useBoard();
  const ref = useRef<HTMLDialogElement>(null);
  const [history, setHistory] = useState<Record<string, CallLog[]> | null>(null);
  const [ctx, setCtx] = useState<Ctx | null>(null);
  const [ignoreRecent, setIgnoreRecent] = useState(!!single);
  const [now0] = useState(() => Date.now());
  // Call from: picked on a start screen (defaulted to this board's number), then every Call goes straight out on it.
  const { numbers, setAuto } = useCallFrom();
  const [started, setStarted] = useState(!!single);
  const askFrom = !started && !!numbers?.some((n) => n.via === "telnyx");
  useEffect(() => {
    if (started && !single) setAuto(true);
    return () => setAuto(false);
  }, [started, single, setAuto]);

  useEffect(() => {
    ref.current?.showModal();
    dialerHistory(buyers.map((b) => b.id)).then(setHistory, () => setHistory({}));
    dialerContext(board.key).then(setCtx, () => setCtx({ stages: {} }));
  }, [buyers, board.key]);

  const pick = useMemo(
    () => (history ? eligible(buyers, history, { recentDays: ignoreRecent ? 0 : recentDays }, now0) : null),
    [buyers, history, ignoreRecent, now0, recentDays],
  );
  const skipped = pick ? pick.noPhone + pick.recent + pick.blocked : 0;

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className={`m-auto max-h-none max-w-none overflow-hidden rounded-xl border border-line bg-canvas p-0 shadow-[0_24px_64px_-12px_rgba(16,24,40,0.35)] ${
        askFrom && pick?.queue.length
          ? "h-auto max-h-[calc(100dvh-48px)] w-[min(460px,calc(100vw-32px))] bg-white backdrop:bg-ink/30 backdrop:backdrop-blur-[2px]"
          : single
          ? "h-[min(640px,calc(100dvh-80px))] w-[min(1100px,calc(100vw-48px))] backdrop:bg-ink/20"
          : "h-[min(760px,calc(100dvh-48px))] w-[min(1120px,calc(100vw-32px))] backdrop:bg-ink/30 backdrop:backdrop-blur-[2px]"
      }`}
    >
      {!pick ? (
        <div className="grid h-full place-items-center text-sm text-muted">Loading {board.nounPlural}…</div>
      ) : !pick.queue.length ? (
        <div className="grid h-full place-items-center p-6">
          <div className="max-w-sm p-6 text-center">
            <h2 className="text-lg font-semibold">Nobody to call</h2>
            <p className="mt-2 text-sm text-muted">
              {[pick.recent && `${pick.recent} called in the last ${recentDays} day${recentDays === 1 ? "" : "s"}`, pick.noPhone && `${pick.noPhone} with no phone`, pick.blocked && `${pick.blocked} marked wrong number or do not call`]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <button onClick={() => ref.current?.close()} className={`${btn} text-muted hover:bg-canvas`}>
                Close
              </button>
              {pick.recent > 0 && (
                <button onClick={() => setIgnoreRecent(true)} className={`${btn} bg-navy text-white hover:bg-navy-deep`}>
                  Call them anyway
                </button>
              )}
            </div>
          </div>
        </div>
      ) : askFrom ? (
        <div className="flex max-h-[calc(100dvh-48px)] flex-col">
          <div className="flex items-start gap-3 border-b border-line px-5 py-4">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy/10 text-navy">
              <Icon d={PHONE_D} className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[15px] font-semibold text-ink">Ready to dial</h2>
              <p className="text-xs text-muted">
                {pick.queue.length.toLocaleString()} {pick.queue.length === 1 ? board.noun : board.nounPlural} · pick the number they&apos;ll see
              </p>
            </div>
            <button onClick={() => ref.current?.close()} aria-label="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-canvas hover:text-ink">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" aria-hidden><path d="M7 7l10 10M17 7 7 17" /></svg>
            </button>
          </div>
          <div className="min-h-0 overflow-y-auto px-5 py-4">
            <div className="mb-2 text-[11px] font-medium uppercase tracking-[0.08em] text-muted/80">Call from</div>
            <CallFromPicker />
          </div>
          <div className="flex items-center justify-end gap-2 border-t border-line bg-canvas/60 px-5 py-3">
            <button onClick={() => ref.current?.close()} className={`${btn} text-muted hover:bg-white`}>
              Cancel
            </button>
            <button onClick={() => setStarted(true)} className={`${btn} bg-navy text-white hover:bg-navy-deep`}>
              Start dialing
            </button>
          </div>
        </div>
      ) : (
        <Session queue={pick.queue} skipped={skipped} history={history ?? {}} ctx={ctx} sampleTexts={sampleTexts} single={single} listings={listings} onExit={() => ref.current?.close()} />
      )}
    </dialog>
  );
}

/** The buyer card off a call: the same Buyer Brief (with notes), Buy Box and Contact tabs. */
export function BuyerProfile({ b: initial }: { b: DirectoryBuyer }) {
  const [b, setB] = useState(initial);
  const [contactId, setContactId] = useState<string | null>(initial.contactId ?? null);
  const [calls, setCalls] = useState<CallLog[]>([]);
  useEffect(() => {
    let live = true;
    dialerHistory([initial.id]).then((h) => live && setCalls(h[initial.id] ?? []), () => {});
    return () => {
      live = false;
    };
  }, [initial.id]);
  return (
    <Brief
      b={b}
      contactId={contactId}
      calls={calls}
      onSaved={(nb, cid) => {
        setB(nb);
        if (cid) setContactId(cid);
      }}
    />
  );
}

function Session({
  queue,
  skipped,
  history: initial,
  ctx,
  sampleTexts,
  single,
  listings,
  onExit,
}: {
  sampleTexts?: GhlText[];
  single?: boolean;
  listings?: Record<string, DialListing[]>;
  queue: DirectoryBuyer[];
  skipped: number;
  history: Record<string, CallLog[]>;
  ctx: Ctx | null;
  onExit: () => void;
}) {
  const board = useBoard();
  const [at, setAt] = useState(0);
  // Called from a card: the phone is already ringing, so open on the call.
  const [phase, setPhase] = useState<Phase>(single ? "call" : "brief");
  const [callStart, setCallStart] = useState<number | null>(() => (single ? Date.now() : null));
  const [callEnd, setCallEnd] = useState<number | null>(null);
  const [history, setHistory] = useState(initial);
  const [results, setResults] = useState<CallLog[]>([]);
  const [contacts, setContacts] = useState<Record<string, string | null>>(() => Object.fromEntries(queue.map((b) => [b.id, b.contactId ?? null])));
  const [toast, setToast] = useState<{ text: string; error?: boolean; at: number } | null>(null);
  // Notifications fade after a few seconds.
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast((x) => (x?.at === toast.at ? null : x)), toast.error ? 7000 : 4000);
    return () => clearTimeout(t);
  }, [toast]);
  const now = useNow(phase === "call");

  // Buyers whose buy box was edited this session (so the brief updates right away).
  const [edited, setEdited] = useState<Record<string, DirectoryBuyer>>({});
  const b = queue[at] ? (edited[queue[at].id] ?? queue[at]) : undefined;
  const contactId = b ? contacts[b.id] : null;
  const call = useCallLink()(b ? { phone: b.phone, contactId, buyerId: b.id } : { phone: null });

  const startCall = () => {
    setCallStart(Date.now());
    setCallEnd(null);
    setPhase("call");
  };
  const toNext = () => {
    setCallStart(null);
    setCallEnd(null);
    if (single) return onExit();
    if (at + 1 >= queue.length) return setPhase("done");
    setAt(at + 1);
    setPhase("brief");
  };

  if (phase === "done" || !b) return <Summary results={results} total={queue.length} onExit={onExit} />;

  return (
    <div className="relative flex h-full flex-col">
      <header className="relative flex items-center gap-2.5 border-b border-line bg-white px-5 py-3 text-ink">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-navy/10 text-navy">
          <Icon d={phase === "brief" ? SPARK_D : PHONE_D} className="h-3.5 w-3.5" />
        </span>
        <h2 className="text-[15px] font-semibold">{phase === "brief" ? "Pre-Call Brief" : "On Call"}</h2>
        {!single && (
          <span className="text-xs tabular-nums text-muted">
            {board.Noun} {at + 1} of {queue.length}
            {skipped ? ` · ${skipped} skipped` : ""}
          </span>
        )}
        {!single && (
          <div className="ml-auto max-sm:hidden">
            <CallFromMenu />
          </div>
        )}
        <button onClick={onExit} aria-label="Close" title="Close" className={`${single ? "ml-auto" : "ml-2 max-sm:ml-auto"} grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-canvas hover:text-ink`}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" aria-hidden><path d="M7 7l10 10M17 7 7 17" /></svg>
        </button>
        {!single && (
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-line">
            <span className="block h-full bg-navy transition-all" style={{ width: `${(at / queue.length) * 100}%` }} />
          </span>
        )}
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_340px] lg:overflow-hidden">
        <Brief
          key={b.id}
          b={b}
          contactId={contactId}
          calls={history[b.id] ?? []}
          about={listings?.[b.id] ?? (b.contactId ? listings?.[b.contactId] : undefined)}
          onSaved={(nb, cid) => {
            setEdited((e) => ({ ...e, [b.id]: nb }));
            setContacts((c) => ({ ...c, [b.id]: cid }));
          }}
        />

        <aside className={`flex flex-col border-b border-line lg:overflow-hidden bg-canvas/60 max-lg:order-first lg:min-h-0 lg:border-b-0 lg:border-l ${phase === "brief" ? "" : "min-h-[520px]"}`}>
          {phase === "brief" ? (
            <>
              <div className="flex flex-col gap-5 p-5 max-lg:p-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
                <BuyerBadge b={b} />
                <div className="max-lg:hidden">
                  <UpNext queue={queue.slice(at + 1)} />
                </div>
              </div>
              <div className="border-t border-line p-4">
                <a
                  {...call}
                  onClick={startCall}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-navy py-3 font-semibold text-white hover:bg-navy-deep"
                >
                  <Icon d={PHONE_D} />
                  Start Call
                </a>
                <div className="mt-2 flex justify-center text-xs">
                  <button onClick={toNext} className="font-medium text-navy hover:underline">
                    Skip {board.noun}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="border-b border-line bg-white p-4">
                <div className="flex items-center gap-3">
                  <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-navy/10 text-sm font-semibold text-navy">
                    {initialsOf(headline(b, board.key))}
                    <span className="absolute -right-0.5 -top-0.5 h-3 w-3 animate-pulse rounded-full bg-teal-500 ring-2 ring-white" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{headline(b, board.key)}</div>
                    <div className="text-xs tabular-nums text-muted">{b.phone && fmtPhone(b.phone)}</div>
                  </div>
                  <div className="text-xl font-semibold tabular-nums tracking-tight text-navy">{clock((callEnd ?? now) - (callStart ?? now))}</div>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2">
                  <button
                    onClick={() => {
                      setCallEnd(Date.now());
                      setPhase("result");
                    }}
                    title="End call and log the result"
                    className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#E9C8C4] bg-[#F8ECEA] text-xs font-semibold text-[#9B3B33] hover:bg-[#F2DEDA]"
                  >
                    <Icon d={HANGUP_D} className="h-4 w-4 shrink-0" />
                    End call
                  </button>
                </div>
              </div>
              <Conversation
                key={`c-${b.id}`}
                b={b}
                contactId={contactId}
                sample={sampleTexts}
                onContact={(cid) => setContacts((c) => ({ ...c, [b.id]: cid }))}
              />
            </>
          )}
        </aside>
      </div>

      {toast && (
        <div
          role="status"
          className={`pointer-events-none absolute bottom-5 left-1/2 z-30 flex max-w-[90%] -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium shadow-lg ${
            toast.error ? "bg-[#9B3B33] text-white" : "bg-navy text-white"
          }`}
        >
          {!toast.error && (
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-gold text-navy-deep">
              <Icon d={CHECK_D} className="h-3 w-3" />
            </span>
          )}
          <span className="truncate">{toast.text}</span>
        </div>
      )}

      {phase === "result" && (
        <CallResult
          key={`r-${b.id}-${callStart}`}
          b={b}
          contactId={contactId}
          outcomes={ctx?.outcomes}
          about={listings?.[b.id] ?? (b.contactId ? listings?.[b.contactId] : undefined)}
          calendar={!!ctx?.calendar}
          isLast={at + 1 >= queue.length}
          redial={call}
          onRedial={startCall}
          onContact={(cid) => setContacts((c) => ({ ...c, [b.id]: cid }))}
          onSaved={(log, movedTo, error, then) => {
            if (log) {
              setHistory((h) => ({ ...h, [b.id]: [log, ...(h[b.id] ?? [])] }));
              setResults((r) => [...r, log]);
            }
            setToast(
              error
                ? { text: `Saved here; GHL: ${error}`, error: true, at: Date.now() }
                : log
                  ? { text: `${callLabel(log)}: ${headline(b, board.key)}${movedTo ? ` → moved to ${movedTo}` : ""}`, at: Date.now() }
                  : null,
            );
            if (then === "next") toNext();
            else onExit();
          }}
        />
      )}
    </div>
  );
}

/** Who's on the line: agents are people first (their brokerage below); buyers/investors lead with the company. */
function headline(b: DirectoryBuyer, board: string): string {
  if (board === "agents") return (b.company ? b.contact : null) || b.name;
  return b.company || b.name;
}

/** The listing(s) this contact is being called about, with the reasons it surfaced and quick MLS / CurbView links. */
function ListingCards({ items }: { items?: DialListing[] }) {
  if (!items?.length) return null;
  const icon = "grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-white hover:border-navy/40";
  return (
    <Card title={items.some((l) => l.address) ? `Calling about${items.length > 1 ? ` · ${items.length} listings` : ""}` : "Numbers on file"}>
      <div className="grid gap-3 divide-y divide-line">
        {items.map((l) => (
          <div key={l.mlsNumber ?? l.address} className="pt-3 first:pt-0">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                {l.address && <div className="text-sm font-semibold leading-snug text-ink">{l.address}</div>}
                {l.mlsNumber && <div className="text-[11px] tabular-nums text-muted">MLS #{l.mlsNumber}</div>}
              </div>
              {l.flexmls && (
                <a href={l.flexmls.href} target="_blank" rel="noopener noreferrer" title={`Open in Flexmls (copies MLS # ${l.flexmls.copy})`} aria-label="Open in Flexmls" onClick={() => void navigator.clipboard?.writeText(l.flexmls!.copy).catch(() => {})} className={icon}>
                  <Image src="/brand/sites/mls.png" alt="" width={20} height={20} className="rounded" />
                </a>
              )}
              {l.curbview && (
                <a href={l.curbview.href} target="_blank" rel="noopener noreferrer" title={`Open MLS # ${l.mlsNumber} in CurbView`} aria-label="Open in CurbView" className={icon}>
                  <Image src="/brand/sites/curbview.png" alt="" width={20} height={20} className="rounded" />
                </a>
              )}
            </div>
            {l.phones?.length ? <OtherNumbers phones={l.phones} /> : null}
            {l.reasons.length > 0 && (
              <ul className="mt-2 grid gap-1 border-t border-line pt-2">
                {l.reasons.map((r) => (
                  <li key={r} className="flex gap-2 text-xs leading-snug text-ink/80">
                    <span className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" />
                    {r}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}

/** Backup numbers from an uploaded list: each one calls straight to that number. */
function OtherNumbers({ phones }: { phones: string[] }) {
  const callLink = useCallLink();
  return (
    <div className="mt-2 border-t border-line pt-2">
      <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted">Other numbers</div>
      <ul className="grid gap-1">
        {phones.map((p) => (
          <li key={p} className="flex items-center justify-between gap-2">
            <span className="text-sm tabular-nums text-ink">{fmtPhone(p)}</span>
            <a {...callLink({ phone: p })} title={`Call ${fmtPhone(p)}`} className="inline-flex h-7 items-center gap-1 rounded-md border border-line bg-white px-2 text-xs font-medium text-ink hover:border-navy/40 hover:text-navy">
              Call
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Quick picks for Agent Outreach: how they work with investors, and the areas they cover.
const AGENT_TAG_PICKS = ["investor friendly", "sends off-market", "creative friendly", "cash only", "Phoenix", "Mesa", "Glendale", "Scottsdale", "Chandler", "Gilbert", "Tempe", "Peoria", "Surprise", "Goodyear", "Buckeye", "Queen Creek"];
// Tags the CRM itself sets; shown, but not offered as picks.
const SYSTEM_TAGS = new Set(["listing agent"]);

/** Tags on the contact (saved to GHL): type one and press Enter, or tap a quick pick. */
function TagBox({ b, contactId, onContact }: { b: DirectoryBuyer; contactId: string | null; onContact: (cid: string) => void }) {
  const board = useBoard();
  const [tags, setTags] = useState<string[]>(() => [...new Set(b.tags.map((t) => t.toLowerCase()))]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const has = (t: string) => tags.includes(t.toLowerCase());
  const change = async (add: string[], remove: string[]) => {
    const prev = tags;
    setTags((cur) => [...cur.filter((t) => !remove.includes(t)), ...add.filter((t) => !cur.includes(t))]);
    setError(null);
    const r = await dialerTags(b.id, contactId, add, remove, board.key);
    if (r.error) {
      setTags(prev);
      return setError(r.error);
    }
    if (r.tags) setTags(r.tags.map((t) => t.toLowerCase()));
    if (r.contactId && r.contactId !== contactId) onContact(r.contactId);
  };
  const addDraft = () => {
    const t = draft.trim().toLowerCase();
    setDraft("");
    if (t && !has(t)) void change([t], []);
  };
  const picks = board.key === "agents" ? AGENT_TAG_PICKS.filter((p) => !has(p)) : [];
  return (
    <Card title="Tags">
      {/* One soft field around the chips and the input; it tints on focus instead of the browser's black outline. */}
      <div
        onClick={(e) => (e.currentTarget.querySelector("input") as HTMLInputElement | null)?.focus()}
        className="flex cursor-text flex-wrap items-center gap-1.5 rounded-xl border border-line bg-canvas/40 px-2 py-1.5 transition-colors focus-within:border-navy/30 focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(4,124,67,0.08)]"
      >
        {tags.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded-full border border-navy/15 bg-navy/[0.07] py-0.5 pl-2.5 pr-1 text-xs font-semibold text-navy">
            {t}
            {!SYSTEM_TAGS.has(t) && (
              <button type="button" onClick={() => void change([], [t])} aria-label={`Remove ${t}`} className="grid h-4 w-4 place-items-center rounded-full text-navy/60 hover:bg-navy/10 hover:text-navy">
                ×
              </button>
            )}
          </span>
        ))}
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              addDraft();
            }
          }}
          onBlur={addDraft}
          placeholder={tags.length ? "Add a tag…" : "Add a tag (area, investor friendly…)"}
          style={{ outline: "none", boxShadow: "none", border: 0 }}
          className="min-w-[140px] flex-1 bg-transparent px-1 py-1 text-sm placeholder:text-muted/70"
        />
      </div>
      {picks.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {picks.map((p) => (
            <button key={p} type="button" onClick={() => void change([p.toLowerCase()], [])} className="rounded-full border border-dashed border-line px-2.5 py-0.5 text-xs font-medium text-muted hover:border-navy/40 hover:text-navy">
              + {p}
            </button>
          ))}
        </div>
      )}
      {error && <p className="mt-2 text-xs text-[#9B3B33]">{error}</p>}
    </Card>
  );
}

function BuyerBadge({ b }: { b: DirectoryBuyer }) {
  const board = useBoard();
  return (
    <div className="flex items-center gap-3">
      <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-navy/10 text-sm font-semibold text-navy">
        {initialsOf(headline(b, board.key))}
        {b.vip && <span className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full bg-gold text-[9px] text-navy-deep ring-2 ring-white">★</span>}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold">{headline(b, board.key)}</div>
        <div className="truncate text-xs text-muted">
          {[b.company ? (board.key === "agents" ? b.company : b.contact || b.name) : null, b.phone && fmtPhone(b.phone), b.vip ? "VIP" : null].filter(Boolean).join(" · ")}
        </div>
        <div className="truncate text-xs text-navy">{list([...b.cities.slice(0, 3), ...b.states]) || "No market set"}</div>
      </div>
    </div>
  );
}

/** The buyers still to call this session. */
function UpNext({ queue }: { queue: DirectoryBuyer[] }) {
  const board = useBoard();
  const { noun } = board;
  if (!queue.length) return <p className="text-center text-xs text-muted">Last {noun} on this dialer</p>;
  return (
    <div>
      <div className="pb-1 text-xs font-medium text-muted">Up next · {queue.length}</div>
      <ul className="divide-y divide-line">
        {queue.slice(0, 5).map((q) => (
          <li key={q.id} className="flex items-center gap-3 py-2">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-canvas text-[11px] font-semibold text-navy">{initialsOf(headline(q, board.key))}</span>
            <span className="min-w-0 flex-1 truncate text-sm">{headline(q, board.key)}</span>
            <span className="text-xs tabular-nums text-muted">{q.phone && fmtPhone(q.phone)}</span>
          </li>
        ))}
        {queue.length > 5 && <li className="py-2 text-xs text-muted">+{queue.length - 5} more</li>}
      </ul>
    </div>
  );
}

/** Who you're talking to, read from their tags, buy box and notes, with how to pitch them. */
/** Who you're talking to. Tap to add or remove a type (saved as a GHL tag). */
export function BuyerTypeBanner({ b, types, contactId, onSaved }: { b: DirectoryBuyer; types: BuyerType[]; contactId: string | null; onSaved: (b: DirectoryBuyer, contactId: string) => void }) {
  const board = useBoard();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const has = (id: string) => types.find((t) => t.id === id);
  const toggle = async (t: (typeof BUYER_TYPES)[number]) => {
    const found = has(t.id);
    const on = !found;
    setBusy(t.id);
    setError(null);
    const drop = b.tags.filter((x) => x.toLowerCase() === t.tag || t.match.test(x));
    const res = await setBuyerType(b.id, contactId, t.id, on, drop, board.key);
    setBusy(null);
    if (res.error) return setError(res.error);
    const tags = on ? [...b.tags, t.tag] : b.tags.filter((x) => !drop.includes(x));
    onSaved({ ...b, tags }, res.contactId ?? contactId ?? "");
  };
  return (
    <div className="rounded-xl border border-line bg-white px-4 py-2.5 text-ink">
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 py-0.5">
          <span className="text-xs font-medium text-muted">You&apos;re talking to</span>
          {types.map((t) => (
            <span key={t.id} title={`From ${t.from}`} className="rounded-full bg-navy/10 px-2.5 py-0.5 text-sm font-medium text-navy">
              {t.label}
            </span>
          ))}
          {!types.length && <span className="text-sm text-muted">Unknown type</span>}
        </div>
        <button
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          title={open ? "Done" : "Edit buyer type"}
          aria-label={open ? "Done" : "Edit buyer type"}
          className={`grid h-7 w-7 shrink-0 place-items-center rounded-full transition-colors ${open ? "bg-navy/10 text-navy" : "text-muted hover:bg-canvas hover:text-ink"}`}
        >
          <Icon d={open ? CHECK_D : "M15.5 4.5 19.5 8.5 9 19H5v-4Z"} className="h-3.5 w-3.5" />
        </button>
      </div>
      {open && (
        <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-line pt-2.5">
          {BUYER_TYPES.map((t) => {
            const found = has(t.id);
            // A type read from notes or the buy box can't be untagged; change it there.
            const locked = !!found && !found.from.startsWith("tag");
            return (
              <button
                key={t.id}
                onClick={() => toggle(t)}
                disabled={!!busy || locked}
                aria-pressed={!!found}
                title={locked ? `Found in ${found!.from}` : found ? `Remove ${t.label}` : `Add ${t.label}`}
                className={`rounded-full px-3 py-1 text-sm font-semibold transition-colors disabled:cursor-default ${
                  found ? "border border-navy/30 bg-navy/[0.06] text-navy" : "border border-line text-ink/75 hover:bg-canvas hover:text-ink"
                } ${busy === t.id ? "opacity-60" : ""} ${locked ? "opacity-80" : ""}`}
              >
                {found ? "✓ " : "+ "}
                {t.label}
              </button>
            );
          })}
          {error && <p className="w-full text-xs text-[#F3B8B1]">{error}</p>}
        </div>
      )}
    </div>
  );
}

function Card({ title, tint, children }: { title: string; tint?: boolean; children: React.ReactNode }) {
  return (
    <section className={`rounded-xl border p-4 ${tint ? "border-gold/40 bg-gold-soft/60" : "border-line bg-white shadow-[0_1px_3px_rgba(16,24,40,0.08)]"}`}>
      <h3 className="text-xs font-medium text-muted">{title}</h3>
      <div className="mt-2 text-sm leading-relaxed">{children}</div>
    </section>
  );
}

function Point({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3 py-1">
      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-navy text-white">
        <Icon d={CHECK_D} className="h-3 w-3" />
      </span>
      <span>
        <span className="font-semibold">{label}:</span> {children}
      </span>
    </li>
  );
}

/** Left side: the buyer brief (what to know and say) or their full buy box. */
function Brief({
  b,
  contactId,
  calls,
  onSaved,
  about,
}: {
  b: DirectoryBuyer;
  /** The listing(s) this call is about (Deal Search). */
  about?: DialListing[];
  calls: CallLog[];
  contactId: string | null;
  onSaved: (b: DirectoryBuyer, contactId: string) => void;
}) {
  const [tab, setTab] = useState<"brief" | "box" | "contact">("brief");
  const closed = b.deals.length;
  const { Noun, key, buyerExtras } = useBoard();
  // Buy box and money questions fit people who buy (Buyers, Investors), not Sellers or Agent Outreach.
  const buys = buyerExtras || key === "investors";
  const types = useMemo(() => buyerTypes(b), [b]);
  const tabBtn = "px-1 pb-2.5 -mb-px border-b-2 border-transparent text-sm font-semibold text-muted transition-colors hover:text-ink aria-selected:border-navy aria-selected:text-navy";

  return (
    <main className="flex flex-col gap-3 bg-canvas p-5 lg:min-h-0 lg:overflow-y-auto">
      {buyerExtras && <BuyerTypeBanner b={b} types={types} contactId={contactId} onSaved={onSaved} />}
      <div role="tablist" className="flex gap-6 border-b border-line px-1">
        <button role="tab" aria-selected={tab === "brief"} onClick={() => setTab("brief")} className={tabBtn}>
          {Noun} Brief
        </button>
        {buys && (
          <button role="tab" aria-selected={tab === "box"} onClick={() => setTab("box")} className={tabBtn}>
            Buy Box
          </button>
        )}
        <button role="tab" aria-selected={tab === "contact"} onClick={() => setTab("contact")} className={tabBtn}>
          Contact
        </button>
      </div>

      {tab === "brief" ? (
        <>
          <Card title="Pre-call brief">
            <ul>
              <Point label="Last touch">{calls[0] ? `${callLabel(calls[0])}, ${ago(calls[0].at)}${calls[0].by ? ` (${calls[0].by})` : ""}` : "No calls logged yet"}</Point>
              {buys && (
                <>
                  <Point label="Deals with us">
                    {closed ? `${closed} closed` : "None yet"}
                    {b.dealsLastYear ? ` · ${b.dealsLastYear} deals last year` : ""}
                  </Point>
                  <Point label="Buying">{list([list([...b.cities, ...b.counties.map((c) => `${c} County`), ...b.states]), list(b.priceRanges), list(b.strategies)]) || "Not filled in"}</Point>
                  <Point label="Money">{list([b.funding, b.closeTime && `closes in ${b.closeTime}`, b.proofOfFunds && `POF: ${b.proofOfFunds}`]) || "Unknown"}</Point>
                </>
              )}
            </ul>
          </Card>
          <ListingCards items={about} />
          <TagBox key={`t-${b.id}`} b={b} contactId={contactId} onContact={(cid) => onSaved(b, cid)} />
          <NotesLog b={b} contactId={contactId} calls={calls} onContact={(cid) => onSaved(b, cid)} />
        </>
      ) : tab === "box" && buys ? (
        <BuyBoxEditor b={b} contactId={contactId} onSaved={onSaved} />
      ) : (
        <ContactEditor b={b} contactId={contactId} onSaved={onSaved} />
      )}
    </main>
  );
}

/** Localhost with no GHL: a few made-up notes so the log can be seen. */
function sampleNotes(b: DirectoryBuyer): GhlNote[] {
  const h = 3_600_000;
  const t = Date.now();
  return [
    { id: "s1", body: `Call: Interested (Steven)\nLikes Queen Creek. Wants photos before walking anything.`, at: t - 26 * h },
    { id: "s2", body: `Said they closed 2 last month, ${b.funding ? b.funding.toLowerCase() : "cash"}. Can close in 10 days.\n— Steven`, at: t - 9 * 24 * h },
    { id: "s3", body: "Call: No answer · Voicemail (Steven)", at: t - 16 * 24 * h },
  ];
}

/** Every note on this buyer, newest first, with a box to add one. Saved to their GHL contact. */
export function NotesLog({ b, contactId, calls, onContact }: { b: DirectoryBuyer; contactId: string | null; calls: CallLog[]; onContact: (contactId: string) => void }) {
  const board = useBoard();
  const [loaded, setLoaded] = useState<GhlNote[] | null>(null);
  const [mine, setMine] = useState<GhlNote[]>([]);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    dialerNotes(contactId).then((r) => live && setLoaded(r.notes ?? []), () => live && setLoaded([]));
    return () => {
      live = false;
    };
  }, [contactId]);

  // GHL has the call notes too; with nothing from GHL, fall back to calls logged here.
  const fromCalls: GhlNote[] = calls.filter((c) => c.note).map((c) => ({ id: `call-${c.at}`, body: `Call: ${callLabel(c)}${c.by ? ` (${c.by})` : ""}\n${c.note}`, at: c.at }));
  const demo = process.env.NODE_ENV === "development" && loaded !== null && loaded.length === 0 && !fromCalls.length;
  const base = loaded?.length ? loaded : demo ? sampleNotes(b) : fromCalls;
  const log = [...mine, ...base].sort((x, y) => y.at - x.at);

  const save = async () => {
    const text = draft.trim();
    if (!text || saving) return;
    setSaving(true);
    setError(null);
    const res = await dialerNote(b.id, contactId, text, board.key);
    setSaving(false);
    if (res.error || !res.note) return setError(res.error ?? "Couldn't save the note");
    setMine((m) => [res.note!, ...m]);
    setDraft("");
    if (res.contactId && res.contactId !== contactId) onContact(res.contactId);
  };

  return (
    <section className="rounded-xl border border-line bg-white shadow-[0_1px_3px_rgba(16,24,40,0.08)]">
      <div className="flex items-baseline justify-between gap-3 px-4 pt-4">
        <h3 className="text-xs font-medium text-muted">Notes{log.length ? ` · ${log.length}` : ""}</h3>
        {demo && <span className="text-[11px] text-muted">Sample notes · localhost only</span>}
      </div>

      <div className="space-y-2 px-4 pb-3 pt-3">
        {b.notes && <NoteRow kind="On file" text={b.notes} />}
        {loaded === null && <p className="py-2 text-sm text-muted">Loading notes…</p>}
        {loaded !== null && !log.length && !b.notes && <p className="py-2 text-sm text-muted">No notes yet. Add the first one below.</p>}
        {/* Oldest first, so the newest sits right above the box. */}
        {[...log].reverse().map((n) => {
          const lines = n.body.split("\n");
          const call = lines[0].match(/^Call: (.+?)(?: \((.+)\))?$/);
          const signed = lines.at(-1)?.match(/^— (.+)$/);
          const text = (call ? lines.slice(1) : signed ? lines.slice(0, -1) : lines).join("\n").trim();
          return <NoteRow key={n.id} kind={call ? call[1] : "Note"} call={!!call} by={call?.[2] ?? signed?.[1]} at={n.at} text={text} />;
        })}
      </div>

      <div className="border-t border-line p-3">
        <div className="flex items-end gap-2">
          <textarea
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              e.target.style.height = "auto";
              e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                save();
              }
            }}
            rows={1}
            placeholder="Add a note…"
            className="block max-h-[140px] min-h-10 flex-1 resize-none rounded-xl border border-line bg-white px-3 py-2 text-base outline-none placeholder:text-muted/70 focus:border-navy focus:ring-2 focus:ring-navy/15 sm:text-sm"
          />
          <button onClick={save} disabled={!draft.trim() || saving} className="h-10 shrink-0 rounded-xl bg-navy px-4 text-sm font-semibold text-white hover:bg-navy-deep disabled:opacity-40">
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
        {error && <p className="mt-1.5 text-xs text-[#9B3B33]">{error}</p>}
      </div>
    </section>
  );
}

function NoteRow({ kind, call, by, at, text }: { kind: string; call?: boolean; by?: string; at?: number; text: string }) {
  return (
    <div className="rounded-lg bg-canvas px-3 py-2.5">
      <div className="flex items-center gap-2 text-xs">
        <span className={`inline-flex items-center gap-1 font-semibold ${call ? "text-navy" : "text-ink/70"}`}>
          {call && <Icon d={PHONE_D} className="h-3 w-3" />}
          {kind}
        </span>
        <span className="ml-auto text-muted">{[by, at ? ago(at) : null].filter(Boolean).join(" · ")}</span>
      </div>
      {text && <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-ink">{text}</p>}
    </div>
  );
}

const blank: Person = { contactId: null, firstName: "", lastName: "", phone: "", email: "" };
/** The main contact from the buyer record, before GHL answers (or when they have no GHL contact yet). */
function fromRecord(b: DirectoryBuyer, contactId: string | null): Person {
  const [firstName = "", ...rest] = (b.contact || b.name).trim().split(/\s+/);
  return { contactId, firstName, lastName: rest.join(" "), phone: b.phone ?? "", email: b.email ?? "" };
}
const fullName = (p: Person) => [p.firstName, p.lastName].map((x) => x.trim()).filter(Boolean).join(" ");
const samePerson = (a: Person, c: Person) => a.firstName === c.firstName && a.lastName === c.lastName && a.phone === c.phone && a.email === c.email;

/** Contact tab: fix the main contact's name, phone and email, and keep everyone else at their company. */
export function ContactEditor({ b, contactId, onSaved }: { b: DirectoryBuyer; contactId: string | null; onSaved: (b: DirectoryBuyer, contactId: string) => void }) {
  const board = useBoard();
  const [saved, setSaved] = useState<Person>(() => fromRecord(b, contactId));
  const [main, setMain] = useState<Person>(saved);
  const [others, setOthers] = useState<Person[] | null>(null);
  const callLink = useCallLink();
  const [editing, setEditing] = useState<{ at: number | "new"; p: Person } | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let live = true;
    dialerPeople(b.id, contactId).then(
      (r) => {
        if (!live) return;
        if (r.main) {
          setSaved(r.main);
          setMain(r.main);
        }
        setOthers(r.others ?? []);
      },
      () => live && setOthers([]),
    );
    return () => {
      live = false;
    };
    // Load once per buyer; a contact made by saving here doesn't need a reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [b.id]);

  const dirty = !samePerson(main, saved);
  const saveMain = async () => {
    setPending("main");
    setError(null);
    const res = await saveMainPerson(b.id, contactId, main, board.key);
    setPending(null);
    if (res.error) return setError(res.error);
    setSaved(main);
    setDone(true);
    setTimeout(() => setDone(false), 2500);
    onSaved({ ...b, contact: fullName(main), name: b.company ? b.name : fullName(main) || b.name, phone: main.phone || b.phone, email: main.email || b.email }, res.contactId ?? contactId ?? "");
  };
  const saveOther = async () => {
    if (!editing) return;
    setPending("other");
    setError(null);
    const res = await savePerson(b.id, b.company ?? null, editing.p);
    setPending(null);
    if (res.error || !res.person) return setError(res.error ?? "Couldn't save");
    const p = res.person;
    setOthers((o) => (editing.at === "new" ? [...(o ?? []), p] : (o ?? []).map((x, i) => (i === editing.at ? p : x))));
    setEditing(null);
  };
  const remove = async (i: number) => {
    const p = others?.[i];
    if (!p?.contactId) return;
    setOthers((o) => (o ?? []).filter((_, j) => j !== i));
    const res = await removePerson(b.id, p.contactId);
    if (res.error) {
      setError(res.error);
      setOthers((o) => [...(o ?? []).slice(0, i), p, ...(o ?? []).slice(i)]);
    }
  };
  const fields = (p: Person, set: (p: Person) => void) => (
    <div className="grid gap-3 @sm:grid-cols-2 [&>*]:min-w-0">
      <TextField label="First name" value={p.firstName} onChange={(v) => set({ ...p, firstName: v })} />
      <TextField label="Last name" value={p.lastName} onChange={(v) => set({ ...p, lastName: v })} />
      <TextField label="Phone" value={p.phone} onChange={(v) => set({ ...p, phone: v })} placeholder="(602) 555-0100" />
      <TextField label="Email" value={p.email} onChange={(v) => set({ ...p, email: v })} placeholder="name@company.com" />
    </div>
  );
  const ghost = "rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-semibold text-ink/80 hover:border-navy/40 hover:text-navy";
  const primary = "rounded-lg bg-navy px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-navy-deep disabled:opacity-40";

  return (
    <div className="@container space-y-3">
      <Section title="Main contact" hint={b.company ?? undefined}>
        {fields(main, setMain)}
        <div className="mt-4 flex items-center justify-end gap-3">
          {done && <span className="text-sm font-semibold text-teal-700">✓ Saved to GHL</span>}
          {dirty && (
            <button onClick={() => setMain(saved)} className={ghost}>
              Undo
            </button>
          )}
          <button onClick={saveMain} disabled={!dirty || pending === "main"} className={primary}>
            {pending === "main" ? "Saving…" : "Save contact"}
          </button>
        </div>
      </Section>

      <Section title={b.company ? `Others at ${b.company}` : "Other contacts"} hint="Partners, assistants, anyone else who buys">
        {others === null && <p className="text-sm text-muted">Loading…</p>}
        {others?.length === 0 && editing?.at !== "new" && <p className="text-sm text-muted">Nobody else added yet.</p>}
        <ul className="space-y-2">
          {others?.map((p, i) =>
            editing?.at === i ? (
              <li key={p.contactId ?? i} className="rounded-xl border border-line p-3">
                {fields(editing.p, (np) => setEditing({ at: i, p: np }))}
                <div className="mt-3 flex justify-end gap-2">
                  <button onClick={() => setEditing(null)} className={ghost}>
                    Cancel
                  </button>
                  <button onClick={saveOther} disabled={pending === "other"} className={primary}>
                    {pending === "other" ? "Saving…" : "Save"}
                  </button>
                </div>
              </li>
            ) : (
              <li key={p.contactId ?? i} className="flex items-center gap-3 rounded-xl bg-canvas px-3 py-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-navy/10 text-[11px] font-semibold text-navy">{initialsOf(fullName(p) || "?")}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{fullName(p)}</div>
                  <div className="truncate text-xs text-muted">{[p.phone && fmtPhone(p.phone), p.email].filter(Boolean).join(" · ")}</div>
                </div>
                {p.phone && (
                  <a {...callLink({ phone: p.phone, contactId: p.contactId })} title={`Call ${p.firstName}`} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-white hover:text-navy">
                    <Icon d={PHONE_D} className="h-4 w-4" />
                  </a>
                )}
                <button onClick={() => setEditing({ at: i, p })} className="rounded-lg px-2 py-1 text-xs font-semibold text-navy hover:bg-white">
                  Edit
                </button>
                <button onClick={() => remove(i)} className="rounded-lg px-2 py-1 text-xs font-semibold text-muted hover:bg-white hover:text-[#9B3B33]">
                  Remove
                </button>
              </li>
            ),
          )}
        </ul>
        {editing?.at === "new" ? (
          <div className="mt-2 rounded-xl border border-line p-3">
            {fields(editing.p, (np) => setEditing({ at: "new", p: np }))}
            <div className="mt-3 flex justify-end gap-2">
              <button onClick={() => setEditing(null)} className={ghost}>
                Cancel
              </button>
              <button onClick={saveOther} disabled={pending === "other"} className={primary}>
                {pending === "other" ? "Saving…" : "Add contact"}
              </button>
            </div>
          </div>
        ) : (
          <button onClick={() => setEditing({ at: "new", p: blank })} className="mt-3 w-full rounded-xl border border-dashed border-ink/25 py-2.5 text-sm font-semibold text-navy hover:border-navy hover:bg-canvas">
            + Add contact
          </button>
        )}
      </Section>
      {error && <p className="text-sm text-[#9B3B33]">{error}</p>}
    </div>
  );
}

const PROPERTY_TYPES = ["Single family", "Multi-family", "Townhome", "Condo", "Mobile home", "Land"];
const STRATEGIES = ["Fix & flip", "Rental", "BRRRR", "Wholetail", "Creative finance", "Short-term rental"];
const FUNDING = ["Cash", "Hard money", "Private money", "Conventional", "DSCR", "Line of credit", "HELOC", "Self-directed IRA"];

/** Type and press Enter (or comma) to add; × to remove; suggestions add with a tap. */
function ChipField({ label, value, onChange, placeholder, suggest = [] }: { label: string; value: string[]; onChange: (v: string[]) => void; placeholder: string; suggest?: string[] }) {
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);
  // "Fix & flip" and "Fix and flip" are the same pick.
  const norm = (x: string) => x.toLowerCase().replace(/\s*&\s*/g, " and ").replace(/\s+/g, " ").trim();
  const has = (x: string) => value.some((v) => norm(v) === norm(x));
  const add = (x: string) => {
    const t = x.trim().replace(/,$/, "");
    if (t && !has(t)) onChange([...value, t]);
    setDraft("");
  };
  const toggle = (x: string) => (has(x) ? onChange(value.filter((v) => norm(v) !== norm(x))) : add(x));
  const shown = suggest.filter((x) => !draft || norm(x).includes(norm(draft)));
  return (
    <div>
      <div className="font-semibold text-ink/80 mb-1 text-[11px]">{label}</div>
      {/* The choices fold out inside the field itself; typing still adds anything custom. */}
      <div className="overflow-hidden border border-line bg-white shadow-[inset_0_1px_2px_rgba(16,24,40,0.06)] transition-shadow focus-within:border-navy focus-within:ring-2 focus-within:ring-navy/15 rounded-lg">
        <div className="flex items-center gap-1 px-2 min-h-9 py-1">
          {/* Picks stay on one line, side by side; it scrolls sideways when there are more than fit. */}
          <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {value.map((v) => (
              <span key={v} className="flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full border border-navy/15 bg-navy/[0.08] py-0.5 pr-1 font-semibold text-navy pl-2 text-xs">
                {v}
                <button onClick={() => onChange(value.filter((x) => x !== v))} aria-label={`Remove ${v}`} className="grid h-5 w-5 place-items-center rounded-full text-muted hover:bg-white hover:text-ink">
                  ×
                </button>
              </span>
            ))}
            <input
              value={draft}
              onChange={(e) => (e.target.value.endsWith(",") ? add(e.target.value) : setDraft(e.target.value))}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add(draft);
                } else if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
                else if (e.key === "Escape") setOpen(false);
              }}
              onBlur={() => draft && add(draft)}
              placeholder={value.length ? "" : placeholder}
              className="min-w-[5rem] flex-1 bg-transparent px-1 outline-none placeholder:text-muted/70 py-0.5 text-[13px]"
            />
          </div>
          {suggest.length > 0 && (
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-label={open ? `Hide ${label.toLowerCase()} choices` : `Show ${label.toLowerCase()} choices`}
              title={open ? "Hide choices" : `Pick ${label.toLowerCase()}`}
              className="grid shrink-0 place-items-center rounded-md text-muted hover:bg-canvas hover:text-navy h-6 w-6"
            >
              <svg viewBox="0 0 24 24" className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
          )}
        </div>
        {open && suggest.length > 0 && (
          <ul className="max-h-52 overflow-y-auto border-t border-line py-1">
            {shown.map((x) => {
              const on = has(x);
              return (
                <li key={x}>
                  <button type="button" onClick={() => toggle(x)} className="flex w-full items-center gap-2.5 px-3 text-left hover:bg-canvas py-1 text-[13px]">
                    <span className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${on ? "border-navy bg-navy text-white" : "border-ink/25 bg-white"}`}>
                      {on && (
                        <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d="m5 12 5 5 9-10" />
                        </svg>
                      )}
                    </span>
                    <span className={on ? "font-semibold text-navy" : "text-ink/80"}>{x}</span>
                  </button>
                </li>
              );
            })}
            {!shown.length && <li className="px-3 py-1.5 text-xs text-muted">Press Enter to add “{draft}”</li>}
          </ul>
        )}
      </div>
    </div>
  );
}

function TextField({ label, value, onChange, placeholder, list: options }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; list?: string[] }) {
  const id = `dl-${label.replace(/\W/g, "")}`;
  return (
    <label className="block">
      <span className="block font-semibold text-ink/80 mb-1 text-[11px]">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        list={options ? id : undefined}
        className="w-full border border-line bg-white shadow-[inset_0_1px_2px_rgba(16,24,40,0.06)] transition-shadow font-medium outline-none placeholder:font-normal placeholder:text-muted/70 focus:border-navy focus:ring-2 focus:ring-navy/15 h-9 rounded-lg px-2.5 text-[13px]"
      />
      {options && (
        <datalist id={id}>
          {options.map((o) => (
            <option key={o} value={o} />
          ))}
        </datalist>
      )}
    </label>
  );
}

function NumField({ label, value, onChange, suffix, prefix }: { label: string; value: number | null; onChange: (v: number | null) => void; suffix?: string; prefix?: string }) {
  return (
    <label className="block">
      <span className="block font-semibold text-ink/80 mb-1 text-[11px]">{label}</span>
      <span className="flex items-center border border-line bg-white shadow-[inset_0_1px_2px_rgba(16,24,40,0.06)] transition-shadow focus-within:border-navy focus-within:ring-2 focus-within:ring-navy/15 h-9 rounded-lg px-2.5 text-[13px]">
        {prefix && <span className="mr-1 text-sm font-semibold text-navy/60">{prefix}</span>}
        <input
          inputMode="numeric"
          value={value == null ? "" : value.toLocaleString("en-US")}
          onChange={(e) => {
            const d = e.target.value.replace(/[^\d.]/g, "");
            onChange(d === "" ? null : Number(d));
          }}
          placeholder="Any"
          className="min-w-0 flex-1 bg-transparent font-medium tabular-nums outline-none placeholder:font-normal placeholder:text-muted/70 text-[13px]"
        />
        {suffix && <span className="text-xs text-muted">{suffix}</span>}
      </span>
    </label>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-xl border border-line bg-white shadow-[0_1px_3px_rgba(16,24,40,0.08),0_1px_2px_rgba(16,24,40,0.04)] p-3">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <h3 className="shrink-0 font-bold uppercase tracking-wide text-navy text-xs">{title}</h3>
        {hint && <span className="text-xs text-muted">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

/** The buy box, editable mid-call. Saves to the buyer's GHL contact, which List View and Pipeline both read. */
export function BuyBoxEditor({ b, contactId, onSaved }: { b: DirectoryBuyer; contactId: string | null; onSaved: (b: DirectoryBuyer, contactId: string) => void }) {
  const board = useBoard();
  const [start, setStart] = useState(() => buyBoxOf(b));
  const [box, setBox] = useState(start);
  // Bumped on each save: the fields remount, so any open choice list folds back up.
  const [saves, setSaves] = useState(0);
  const [pending, run] = useTransition();
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const set = <K extends keyof BuyBox>(k: K) => (v: BuyBox[K]) => {
    setBox((x) => ({ ...x, [k]: v }));
    setMsg(null);
  };
  const dirty = JSON.stringify(box) !== JSON.stringify(start);
  const save = () =>
    run(async () => {
      const res = await saveBuyBox(b.id, contactId, box, start.areas, board.key);
      if (res.error || !res.contactId) return setMsg({ text: res.error ?? "Couldn't save", error: true });
      setStart(box);
      setMsg({ text: "Saved to GHL" });
      setSaves((n) => n + 1);
      // "✓ Saved" shows briefly, then the button goes away until the next edit.
      setTimeout(() => setMsg((m) => (m && !m.error ? null : m)), 2000);
      onSaved(res.buyer ?? { ...b, ...box, cities: b.cities, states: b.states, counties: b.counties }, res.contactId);
    });

  return (
    <div className="@container flex flex-col gap-3 pb-20">
      <Section title="Where they buy" hint="Cities, counties (“Pinal County”) or states (“AZ”)">
        <ChipField key={`areas${saves}`} label="Areas" value={box.areas} onChange={set("areas")} placeholder="Type an area and press Enter" />
      </Section>
      <Section title="What they buy">
        <div className="grid [&>*]:min-w-0 gap-3">
          <div>
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <NumField label="Min price" value={box.priceMin} onChange={set("priceMin")} prefix="$" />
              </div>
              <span className="pb-2 text-muted">–</span>
              <div className="min-w-0 flex-1">
                <NumField label="Max price" value={box.priceMax} onChange={set("priceMax")} prefix="$" />
              </div>
            </div>
          </div>
          <ChipField key={`types${saves}`} label="Property types" value={box.propertyTypes} onChange={set("propertyTypes")} placeholder="Add a type" suggest={PROPERTY_TYPES} />
          <ChipField key={`strategy${saves}`} label="Exit strategy" value={box.strategies} onChange={set("strategies")} placeholder="Add a strategy" suggest={STRATEGIES} />
        </div>
      </Section>
      <Section title="Must haves">
        <div className="grid grid-cols-2 gap-3 @xl:grid-cols-5 [&>*]:min-w-0">
          <NumField label="Min beds" value={box.minBeds} onChange={set("minBeds")} />
          <NumField label="Min baths" value={box.minBaths} onChange={set("minBaths")} />
          <NumField label="Min sqft" value={box.minSqft} onChange={set("minSqft")} />
          <NumField label="Max sqft" value={box.maxSqft} onChange={set("maxSqft")} />
          <NumField label="Built after" value={box.minYear} onChange={set("minYear")} />
        </div>
      </Section>
      <Section title="How they pay">
        <div className="grid gap-3 @sm:grid-cols-2 [&>*]:min-w-0">
          {/* Several sources: tap to add, saved as "Cash, Hard money". */}
          <div className="@sm:col-span-2">
            <ChipField
              key={`funding${saves}`}
              label="Funding"
              value={box.funding.split(/\s*,\s*/).filter(Boolean)}
              onChange={(v) => set("funding")(v.join(", "))}
              placeholder="Add a funding source"
              suggest={FUNDING}
            />
          </div>
          <TextField label="Closes in" value={box.closeTime} onChange={set("closeTime")} placeholder="e.g. 10 days" />
          <TextField label="Proof of funds" value={box.proofOfFunds} onChange={set("proofOfFunds")} placeholder="On file, requested…" />
          <TextField label="Title company" value={box.titleCompany} onChange={set("titleCompany")} placeholder="Their title company" />
        </div>
      </Section>

      {/* Only there with something to save: Save → Saving… → ✓ Saved, then it goes away. */}
      {(dirty || pending || msg) && (
      <div className="sticky bottom-0 flex flex-col items-center gap-1.5 bg-gradient-to-t from-[#F5F6F8] via-[#F5F6F8]/95 to-transparent pb-1 pt-4">
        <button
          onClick={save}
          disabled={!dirty || pending}
          className={`min-w-[220px] rounded-full px-6 py-2.5 text-sm font-semibold shadow-[0_4px_12px_-2px_rgba(16,24,40,0.2)] transition-colors ${
            dirty ? "bg-navy text-white hover:bg-navy-deep" : msg && !msg.error ? "bg-teal-600 text-white" : "bg-line text-muted shadow-none"
          } disabled:cursor-default`}
        >
          {pending ? "Saving…" : dirty ? "Save buy box" : msg && !msg.error ? "✓ Saved" : "Save buy box"}
        </button>
        {msg?.error && <span className="text-xs text-[#9B3B33]">{msg.text}</span>}
      </div>
      )}
    </div>
  );
}

/** After the call: what happened, the phone status, a note or a text, then the next buyer. */
function CallResult({
  b,
  contactId,
  outcomes,
  calendar,
  isLast,
  redial,
  onRedial,
  onContact,
  onSaved,
  about,
}: {
  b: DirectoryBuyer;
  contactId: string | null;
  /** The listings this call was about (Deal Search); noted on the contact with the result. */
  about?: DialListing[];
  /** The board's own result buttons (Agent Outreach: its pipeline stages); Buyers' OUTCOMES when left out. */
  outcomes?: OutcomeOption[];
  /** The appointments Google Calendar is connected. */
  calendar: boolean;
  isLast: boolean;
  /** Where Redial dials (LeadConnector, see useCallLink). */
  redial: CallLink;
  onRedial: () => void;
  onContact: (cid: string) => void;
  onSaved: (log: CallLog | null, movedTo: string | undefined, error: string | undefined, then: "next" | "exit") => void;
}) {
  const board = useBoard();
  const [result, setResult] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [tab, setTab] = useState<"note" | "sms">("note");
  const [note, setNote] = useState("");
  const [sms, setSms] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // Appointment / walkthrough: when it is (datetime-local, this browser's time zone) → the appointments calendar.
  const [when, setWhen] = useState("");
  const [mode, setMode] = useState<MeetingMode>("in-person");
  const [address, setAddress] = useState("");
  const pathname = usePathname();
  const picked = (outcomes ?? OUTCOMES).find((o) => o.id === result);
  const kind = picked && "kind" in picked && picked.kind ? picked.kind : resultKind(result);
  const booking = !!kind;
  const ready = !!(result || status) && (!booking || !!when) && (kind !== "walkthrough" || !!address.trim());
  const blocked = callBlocked(b);

  const save = (then: "next" | "exit") =>
    start(async () => {
      if (!ready) return onSaved(null, undefined, undefined, then);
      setError(null);
      const res = await logCall(
        b.id,
        contactId,
        { outcome: result, status },
        note,
        board.key,
        booking && when ? { at: new Date(when).getTime(), mode: kind === "appointment" ? mode : null, address: kind === "walkthrough" ? address : null } : null,
        about?.length
          ? {
              name: headline(b, board.key),
              about: about.some((l) => l.mlsNumber)
                ? `About ${about.map((l) => (l.mlsNumber ? `${l.address} (MLS #${l.mlsNumber})` : l.address)).join("; ")}, from Deal Search`
                : `About ${about.map((l) => l.address).join("; ")}`,
            }
          : null,
      );
      if (!res.log) return setError(res.error ?? "Couldn't save");
      if (res.contactId) onContact(res.contactId);
      onSaved(res.log, res.movedTo, res.error, then);
    });
  const sendSms = () =>
    start(async () => {
      const res = await dialerText(b.id, contactId, sms, board.key);
      if (res.contactId) onContact(res.contactId);
      if (res.error) return setError(res.error);
      setSent(sms.trim());
      setSms("");
    });
  const chip = "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors";

  return (
    <div className="absolute inset-0 z-10 grid place-items-center bg-ink/30 p-4">
      <div className="max-h-full w-full max-w-2xl overflow-y-auto rounded-xl border border-line bg-canvas shadow-[0_24px_60px_-16px_rgba(17,17,16,0.3)]">
        <div className="flex items-center gap-3 border-b border-line bg-white px-5 py-3.5 text-ink">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-navy/10 text-navy">
            <Icon d={PHONE_D} className="h-4 w-4" />
          </span>
          <h2 className="text-[15px] font-semibold">Call Result</h2>
          <div className="ml-auto flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-navy/10 text-[11px] font-semibold text-navy">{initialsOf(headline(b, board.key))}</span>
          <div>
            <div className="text-sm font-semibold leading-tight">{headline(b, board.key)}</div>
            <div className="text-xs tabular-nums text-muted">{b.phone && fmtPhone(b.phone)}</div>
          </div>
        </div>
        </div>
        <div className="p-5 pt-1">
        {blocked && (
          <p role="alert" className="mt-4 rounded-xl border border-[#E9C8C4] bg-[#F8ECEA] px-3.5 py-2.5 text-sm font-medium text-[#9B3B33]">
            {blocked}: don&apos;t call this number again. It&apos;s blocked on every pipeline.
          </p>
        )}

        <section className="mt-4 border-t border-line pt-4 first-of-type:border-t-0">
          <div className="flex flex-col gap-3 sm:flex-row">
            <h3 className="w-28 shrink-0 text-sm font-semibold text-navy">
              Call Outcome<span className="text-gold">*</span>
            </h3>
            <div className="flex flex-wrap gap-2">
              {(outcomes ?? OUTCOMES).map((o) => (
                <button
                  key={o.id}
                  onClick={() => setResult(result === o.id ? null : o.id)}
                  aria-pressed={result === o.id}
                  className={`${chip} border-line hover:border-navy/30 hover:bg-canvas aria-pressed:border-navy aria-pressed:bg-navy aria-pressed:text-white`}
                >
                  <span className={`h-2 w-2 rounded-full ${o.dot}`} />
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {booking && (
          <section className="mt-4 border-t border-line pt-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <h3 className="w-28 shrink-0 text-sm font-semibold text-navy">
                {kind === "walkthrough" ? "Walkthrough" : "Appointment"}<span className="text-gold">*</span>
              </h3>
              <input
                type="datetime-local"
                value={when}
                onChange={(e) => setWhen(e.target.value)}
                aria-label={kind === "walkthrough" ? "Walkthrough date and time" : "Appointment date and time"}
                className="h-10 rounded-xl border border-line bg-white px-3 text-sm text-ink focus:border-navy focus:outline-none"
              />
              {kind === "appointment" && (
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as MeetingMode)}
                  aria-label="How you'll meet"
                  className="h-10 rounded-xl border border-line bg-white px-3 text-sm text-ink focus:border-navy focus:outline-none"
                >
                  {MEETING_MODES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              )}
              {!calendar && (
                <a href={`/api/auth/google/calendar?back=${encodeURIComponent(pathname)}`} className="text-sm font-medium text-navy underline underline-offset-2">
                  Connect calendar
                </a>
              )}
            </div>
            {kind === "walkthrough" && (
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
                <h3 className="w-28 shrink-0 text-sm font-semibold text-navy">
                  Property<span className="text-gold">*</span>
                </h3>
                <div className="min-w-0 flex-1">
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Address they're stopping by"
                    aria-label="Walkthrough property address"
                    className="h-10 w-full rounded-xl border border-line bg-white px-3 text-base text-ink focus:border-navy focus:outline-none sm:text-sm"
                  />
                  <p className="mt-1.5 text-xs text-muted">They get a text with this address 1 hour and 30 minutes before.</p>
                </div>
              </div>
            )}
          </section>
        )}

        <section className="mt-4 border-t border-line pt-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <h3 className="w-28 shrink-0 text-sm font-semibold text-navy">Phone status</h3>
            <div className="flex flex-wrap gap-2">
              {PHONE_STATUSES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setStatus(status === s.id ? null : s.id)}
                  aria-pressed={status === s.id}
                  className={`${chip} ${s.skip ? "border-[#E9C8C4] text-[#9B3B33] hover:bg-[#F8ECEA] aria-pressed:border-[#9B3B33] aria-pressed:bg-[#9B3B33] aria-pressed:text-white" : "border-line hover:border-navy/40 hover:bg-navy/5 aria-pressed:border-navy-deep aria-pressed:bg-navy-deep aria-pressed:text-white"}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-4 border-t border-line pt-4">
          <div role="tablist" className="flex gap-5 border-b border-line">
            {(["sms", "note"] as const).map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className="pb-2 -mb-px border-b-2 border-transparent text-sm font-semibold text-muted transition-colors hover:text-ink aria-selected:border-navy aria-selected:text-navy"
              >
                {t === "sms" ? "Send SMS" : "Add Note"}
              </button>
            ))}
          </div>
          {tab === "note" ? (
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="What did they say? (saved to their GHL notes)"
              className="mt-3 w-full rounded-xl border border-line px-3 py-2 text-base outline-none focus:border-navy sm:text-sm"
            />
          ) : (
            <div className="mt-3 flex items-end gap-2">
              <textarea
                value={sms}
                onChange={(e) => setSms(e.target.value)}
                rows={2}
                placeholder={`Text ${first(b.contact || b.name) ?? "them"}…`}
                className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2 text-base outline-none focus:border-navy sm:text-sm"
              />
              <button onClick={sendSms} disabled={!sms.trim() || pending} className="grid h-11 w-11 place-items-center rounded-full bg-navy text-white disabled:opacity-40" aria-label="Send text">
                <Icon d="M5 12h14M13 6l6 6-6 6" />
              </button>
            </div>
          )}
          {sent && <p className="mt-2 text-xs text-teal-700">Texted: “{sent.slice(0, 80)}”</p>}
          {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
        </section>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <a {...redial} onClick={onRedial} className="rounded-full border border-navy/20 px-5 py-2.5 text-sm font-semibold text-navy hover:bg-navy/5">
            ↻ Redial
          </a>
          <span className="flex-1" />
          <button
            onClick={() => save("next")}
            disabled={pending || (!ready && !isLast)}
            className="rounded-full bg-navy px-5 py-2.5 text-sm font-medium text-white hover:bg-navy-deep disabled:opacity-40"
          >
            {pending ? "Saving…" : isLast ? "Finish" : `Call Next ${board.Noun}`}
          </button>
          <button onClick={() => save("exit")} disabled={pending} className="rounded-full border border-navy/20 px-5 py-2.5 text-sm font-semibold text-navy hover:bg-navy/5">
            Exit
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}

function Summary({ results, total, onExit }: { results: CallLog[]; total: number; onExit: () => void }) {
  const { nounPlural } = useBoard();
  const counts = new Map<string, number>();
  for (const r of results) counts.set(callLabel(r), (counts.get(callLabel(r)) ?? 0) + 1);
  return (
    <div className="grid h-full place-items-center p-6">
      <div className="w-full max-w-md p-6">
        <h2 className="text-xl font-semibold">Dialer done</h2>
        <p className="mt-1 text-sm text-muted">
          {results.length} of {total} {nounPlural} logged
        </p>
        <ul className="mt-4 divide-y divide-line">
          {[...counts].map(([label, n]) => (
            <li key={label} className="flex justify-between py-2 text-sm">
              <span>{label}</span>
              <span className="font-semibold tabular-nums">{n}</span>
            </li>
          ))}
        </ul>
        <button onClick={onExit} className="mt-6 w-full rounded-full bg-navy py-2.5 text-sm font-semibold text-white hover:bg-navy-deep">
          Close
        </button>
      </div>
    </div>
  );
}


function Conversation({
  b,
  contactId,
  sample,
  onContact,
}: {
  b: DirectoryBuyer;
  contactId: string | null;
  sample?: GhlText[];
  onContact: (contactId: string) => void;
}) {
  const board = useBoard();
  const [loaded, setTexts] = useState<GhlText[] | null>(sample ?? (contactId ? null : []));
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const end = useRef<HTMLDivElement>(null);
  // The thread, refreshed every 15s while this buyer is up (their replies show without leaving the dialer).
  useEffect(() => {
    if (!contactId || sample) return;
    let live = true;
    const load = () => loadContactCard(contactId, true).then((r) => live && setTexts(r.texts ?? []), () => live && setTexts([]));
    load();
    const t = setInterval(load, 15_000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [contactId, sample]);
  const texts = loaded;
  const shown = loaded;
  // Newest text in view: scroll the thread itself (scrollIntoView would also scroll the page on phones).
  const count = shown?.length ?? 0;
  useEffect(() => {
    const el = end.current?.parentElement;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count]);

  const send = () =>
    start(async () => {
      setError(null);
      const body = draft.trim();
      const res = await dialerText(b.id, contactId, body, board.key);
      if (res.contactId && res.contactId !== contactId) onContact(res.contactId);
      if (res.error) return setError(res.error);
      setTexts((t) => [...(t ?? []), { id: `local-${Date.now()}`, body, at: Date.now(), out: true, status: "sending", media: [] }]);
      setDraft("");
    });

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto bg-canvas px-4 py-3">
        {texts === null && <p className="text-sm text-muted">Loading texts…</p>}
        {texts?.length === 0 && <p className="pt-6 text-center text-xs text-muted">No texts with {first(b.contact || b.name) ?? `this ${board.noun}`} yet</p>}
        {shown?.map((t, k) => {
          const prev = shown[k - 1];
          const day = dayLabel(t.at);
          const newDay = !prev || dayLabel(prev.at) !== day;
          const grouped = !newDay && prev && prev.out === t.out && t.at - prev.at < 5 * 60_000;
          return (
            <div key={t.id}>
              {newDay && (
                <div className="my-3 flex items-center gap-3 text-[11px] font-medium text-muted">
                  <span className="h-px flex-1 bg-line" />
                  {day}
                  <span className="h-px flex-1 bg-line" />
                </div>
              )}
              <div className={`flex items-end gap-2 ${t.out ? "justify-end" : "justify-start"} ${grouped ? "mt-0.5" : "mt-2"}`}>
                {!t.out && (
                  <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full bg-line text-[10px] font-semibold text-navy ${grouped ? "invisible" : ""}`}>
                    {initialsOf(b.contact || b.name).slice(0, 1)}
                  </span>
                )}
                <div
                  className={`max-w-[80%] whitespace-pre-wrap break-words px-3 py-2 text-sm leading-snug ${
                    t.out ? (t.status === "failed" ? "rounded-xl rounded-br-md bg-[#9B3B33] text-white" : "rounded-xl rounded-br-md bg-navy text-white") : "rounded-xl rounded-bl-md bg-white text-ink ring-1 ring-line"
                  }`}
                >
                  {t.body}
                </div>
              </div>
              {!(shown[k + 1] && shown[k + 1].out === t.out && shown[k + 1].at - t.at < 5 * 60_000 && dayLabel(shown[k + 1].at) === day) && (
                <div className={`mt-1 text-[10px] text-muted ${t.out ? "pr-1 text-right" : "pl-8"}`}>
                  {timeOf(t.at)}
                  {t.out && t.status === "delivered" ? " · Delivered" : t.out && t.status === "failed" ? " · Failed" : t.out && t.status === "sending" ? " · Sending" : ""}
                </div>
              )}
            </div>
          );
        })}
        <div ref={end} />
      </div>

      <div className="flex items-end gap-2 border-t border-line bg-white p-3">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && draft.trim() && !pending) {
              e.preventDefault();
              send();
            }
          }}
          rows={1}
          placeholder={`Text ${first(b.contact || b.name) ?? "them"}…`}
          className="max-h-32 min-h-10 min-w-0 flex-1 resize-none rounded-xl border border-line px-3 py-2 text-base outline-none [field-sizing:content] focus:border-navy sm:text-sm"
        />
        <button onClick={send} disabled={!draft.trim() || pending} aria-label="Send text" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-navy text-white hover:bg-navy-deep disabled:opacity-40">
          <Icon d="M5 12h14M13 6l6 6-6 6" />
        </button>
      </div>
      {error && <p className="px-3 pb-2 text-xs text-red-700">{error}</p>}
    </>
  );
}
