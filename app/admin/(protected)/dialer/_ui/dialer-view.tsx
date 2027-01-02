"use client";

// The Highlander Dialer page: a source toggle (Pipeline · Upload list · GHL contacts) and the call queue.
// Start dialing opens Highlander's Single Line Dialer (the boards' one) on the board the list is for.
import { useCallback, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { boardOf, type BoardKey } from "@/lib/hub/boards";
import type { DirectoryBuyer } from "@/lib/hub/buyer-directory";
import type { DialListing } from "@/lib/hub/dial-listing";
import { ago, initials, phone as fmtPhone } from "@/lib/hub/format";
import { buildQueue, type DialContact, type ListInfo, type Outcome, type SmartList } from "@/lib/hub/dialer";
import { PageHeader } from "../../hub-nav";
import { btnPrimary, card, cardTitle, pageWide, th } from "../../_ui/look";
import { BoardProvider } from "../../pipeline/_ui/board-context";
import { dialerBuyers } from "../../pipeline/_ui/dialer-actions";
import { Menu, Toasts, type Toast } from "./bits";
import { GhlPanel, PipelinePanel, UploadPanel, type Candidate, type GhlSeed, type PipelineSeed, type UploadSeed } from "./sources";

const BuyerDialer = dynamic(() => import("../../pipeline/_ui/buyer-dialer").then((m) => m.BuyerDialer), { ssr: false });

export type SourceKind = "pipeline" | "upload" | "ghl";
const SOURCES: { key: SourceKind; label: string }[] = [
  { key: "pipeline", label: "Pipeline" },
  { key: "upload", label: "Upload list" },
  { key: "ghl", label: "GHL contacts" },
];
const SKIP_DAYS = [0, 1, 3, 7, 30];
const SKIP_LABEL = (d: number) => `${d} day${d === 1 ? "" : "s"}`;

/** Playground seeds: a source already loaded, or an upload mid-preview. */
export type DialerSeed = {
  source?: SourceKind;
  pipeline?: PipelineSeed;
  upload?: UploadSeed;
  ghl?: GhlSeed;
};

type Open = { board: BoardKey; buyers: DirectoryBuyer[]; listings: Record<string, DialListing[]>; recentDays: number };

/** A queue contact who has no record on the board yet: calls, notes and tags still go to (or make) their GHL contact. */
function dialRecord(c: DialContact): DirectoryBuyer {
  return {
    id: `dialer:${c.key}`, contactId: c.contactId, name: c.name, company: null, contact: c.name, vip: false, phone: c.phone, email: c.email,
    states: [], counties: [], cities: [], tags: c.tags, funding: null, closeTime: null, titleCompany: null, minBeds: null, minBaths: null,
    minSqft: null, maxSqft: null, minYear: null, notes: "", deals: [], dealsLastYear: null, proofOfFunds: null, strategies: [], propertyTypes: [],
    priceRanges: [], createdAt: Date.now(),
  };
}

export function DialerView({
  outcomes,
  lists,
  smartLists,
  ghlConnected,
  contactBase = null,
  now: serverNow,
  seed,
}: {
  outcomes: Outcome[];
  lists: ListInfo[];
  smartLists: SmartList[];
  ghlConnected: boolean;
  /** GHL contact URL prefix: Call opens the contact in LeadConnector. */
  contactBase?: string | null;
  now?: number;
  seed?: DialerSeed;
}) {
  const [now] = useState(() => serverNow ?? Date.now());
  const [source, setSource] = useState<SourceKind>(seed?.source ?? "pipeline");
  const [candidates, setCandidates] = useState<Partial<Record<SourceKind, Candidate | null>>>({});
  const [skipDays, setSkipDays] = useState(1);
  const [open, setOpen] = useState<Open | null>(null);
  const [opening, setOpening] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastSeq = useRef(0);

  const toast = useCallback((text: string, tone: Toast["tone"] = "err") => setToasts((t) => [...t.slice(-2), { id: ++toastSeq.current, text, tone }]), []);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const report = useMemo(
    () => ({
      pipeline: (c: Candidate | null) => setCandidates((s) => ({ ...s, pipeline: c })),
      upload: (c: Candidate | null) => setCandidates((s) => ({ ...s, upload: c })),
      ghl: (c: Candidate | null) => setCandidates((s) => ({ ...s, ghl: c })),
    }),
    [],
  );
  const onError = useCallback((text: string) => toast(text), [toast]);

  const cand = candidates[source] ?? null;
  const q = useMemo(() => (cand ? buildQueue(cand.contacts, { skipDays, now, outcomes }) : null), [cand, skipDays, now, outcomes]);

  /** The queue as Single Line Dialer records: their board record when they have one, else a record made from the row. */
  async function start() {
    if (!q?.queue.length || !cand?.board) return;
    const board = cand.board;
    setOpening(true);
    const ids = [...new Set(q.queue.map((c) => c.contactId).filter((x): x is string => !!x))];
    const onBoard = new Map((await dialerBuyers(ids, board).catch(() => [] as DirectoryBuyer[])).map((b) => [b.contactId, b]));
    const buyers: DirectoryBuyer[] = [];
    const listings: Record<string, DialListing[]> = {};
    const seen = new Set<string>();
    for (const c of q.queue) {
      const b = (c.contactId && onBoard.get(c.contactId)) || dialRecord(c);
      if (seen.has(b.id)) continue;
      seen.add(b.id);
      buyers.push(b);
      if (c.address || c.phones?.length) listings[b.id] = [{ address: c.address ?? "", reasons: [], ...(c.phones?.length ? { phones: c.phones } : {}) }];
    }
    setOpening(false);
    setOpen({ board, buyers, listings, recentDays: skipDays });
  }

  const header = <PageHeader active="dialer" title="Dialer" />;
  // Where the call list comes from: the first dropdown of the toolbar row (no separate tab row).
  const sourceMenu = (
    <Menu
      icon="phone"
      title="Call list from"
      label={SOURCES.find((s) => s.key === source)?.label ?? "Pipeline"}
      value={[source]}
      options={SOURCES.map((s) => ({ value: s.key, label: s.label }))}
      onChange={([v]) => setSource(v as SourceKind)}
    />
  );

  const needsBoard = !!cand && !cand.board;
  const tools = (
    <>
      <Menu
        icon="clock"
        title="Skip called"
        label={skipDays ? `Skip called: ${SKIP_LABEL(skipDays)}` : "Skip called: Off"}
        value={[String(skipDays)]}
        options={SKIP_DAYS.map((d) => ({ value: String(d), label: d ? SKIP_LABEL(d) : "Off" }))}
        onChange={([v]) => setSkipDays(Number(v))}
        align="right"
        className="max-sm:flex-1"
      />
      <button
        type="button"
        className={btnPrimary}
        disabled={!q?.queue.length || needsBoard || opening}
        title={needsBoard ? "Pick who's on this list first" : undefined}
        onClick={start}
      >
        {opening ? "Opening…" : needsBoard ? "Pick who you're calling" : "Start dialing"}
      </button>
    </>
  );

  return (
    <>
      {header}
      <main className={`${pageWide} flex flex-col gap-4`}>
        <div hidden={source !== "pipeline"}>
          <PipelinePanel seed={seed?.pipeline} onLoaded={report.pipeline} onError={onError} tools={source === "pipeline" && tools} lead={source === "pipeline" && sourceMenu} />
        </div>
        <div hidden={source !== "upload"}>
          <UploadPanel lists={lists} seed={seed?.upload} onLoaded={report.upload} onError={onError} tools={source === "upload" && tools} lead={source === "upload" && sourceMenu} />
        </div>
        <div hidden={source !== "ghl"}>
          <GhlPanel connected={ghlConnected} smartLists={smartLists} seed={seed?.ghl} onLoaded={report.ghl} onError={onError} tools={source === "ghl" && tools} lead={source === "ghl" && sourceMenu} />
        </div>

        {q && cand && (
          <section className={card} aria-label="Queue">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-line px-4 py-3">
              <h2 className={cardTitle}>
                {q.queue.length.toLocaleString()} to call{cand.board ? ` · ${boardOf(cand.board).label}` : ""}
              </h2>
              <p className="min-w-0 truncate text-xs text-muted">
                {[
                  cand.note,
                  q.recent && `${q.recent} called recently`,
                  q.blocked && `${q.blocked} DNC`,
                  q.noPhone && `${q.noPhone} no phone`,
                  q.dupes && `${q.dupes} duplicate${q.dupes === 1 ? "" : "s"}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <QueueList queue={q.queue} outcomes={outcomes} now={now} />
          </section>
        )}
      </main>
      {open && (
        <BoardProvider board={open.board} contactBase={contactBase}>
          <BuyerDialer buyers={open.buyers} listings={open.listings} recentDays={open.recentDays} onClose={() => setOpen(null)} />
        </BoardProvider>
      )}
      <Toasts toasts={toasts} dismiss={dismiss} />
    </>
  );
}

function QueueList({ queue, outcomes, now }: { queue: DialContact[]; outcomes: Outcome[]; now: number }) {
  const [limit, setLimit] = useState(100);
  if (!queue.length) return <div className="px-6 py-14 text-center text-sm text-muted">Nobody to call with these filters.</div>;
  const label = (id: string | null) => (id ? outcomes.find((o) => o.id === id)?.label : null);
  const last = (c: DialContact) => (c.lastCalledAt ? `${ago(c.lastCalledAt, now)}${label(c.lastOutcome) ? ` · ${label(c.lastOutcome)}` : ""}` : "Never");
  return (
    <>
      <div className={`hidden grid-cols-[32px_minmax(0,1fr)_160px_minmax(0,220px)_150px] gap-x-4 border-b border-line px-4 py-2 md:grid ${th}`}>
        <span className="col-start-2">Name</span>
        <span>Phone</span>
        <span>Where</span>
        <span>Last called</span>
      </div>
      <ul className="divide-y divide-line">
        {queue.slice(0, limit).map((c) => (
          <li key={c.key} className="grid grid-cols-[32px_minmax(0,1fr)] items-center gap-x-3 px-4 py-3 md:grid-cols-[32px_minmax(0,1fr)_160px_minmax(0,220px)_150px] md:gap-x-4">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-navy/10 text-[11px] font-semibold text-navy max-md:row-span-2">{initials(c.name) || "?"}</span>
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm font-medium text-ink">{c.name}</span>
              {c.tags.length > 0 && (
                <span className="flex min-w-0 shrink items-center gap-1 overflow-hidden">
                  {c.tags.slice(0, 2).map((t) => (
                    <span key={t} className="shrink-0 rounded-full bg-ink/[0.05] px-2 py-px text-[11px] text-ink/65">
                      {t}
                    </span>
                  ))}
                  {c.tags.length > 2 && <span className="shrink-0 text-[11px] text-muted">+{c.tags.length - 2}</span>}
                </span>
              )}
            </div>
            <div className="hidden text-sm tabular-nums text-ink/80 md:block">{c.phone ? fmtPhone(c.phone) : "—"}</div>
            <div className="hidden truncate text-sm text-muted md:block">{c.stage ?? c.address ?? "—"}</div>
            <div className="hidden text-sm text-muted md:block">{last(c)}</div>
            <div className="col-start-2 truncate text-xs text-muted md:hidden">
              <span className="tabular-nums text-ink/80">{c.phone ? fmtPhone(c.phone) : "—"}</span>
              {` · ${c.stage ?? c.address ?? ""}${c.stage || c.address ? " · " : ""}${c.lastCalledAt ? `called ${last(c)}` : "never called"}`}
            </div>
          </li>
        ))}
      </ul>
      {queue.length > limit && (
        <button type="button" onClick={() => setLimit((l) => l + 200)} className="w-full border-t border-line py-3 text-sm font-medium text-navy hover:bg-canvas">
          Show more ({(queue.length - limit).toLocaleString()} left)
        </button>
      )}
    </>
  );
}
