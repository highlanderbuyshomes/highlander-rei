"use client";

// The Highlander Dialer page: a source toggle (Pipeline · Upload list · GHL contacts), the call queue, and the
// dialing session. Outcomes save in the background (optimistic, retried); the session never waits on GHL.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ago, phone as fmtPhone } from "@/lib/hub/format";
import { buildQueue, resumeIndex, type DialContact, type ListInfo, type Outcome, type SmartList } from "@/lib/hub/dialer";
import type { GhlNote } from "@/lib/hub/ghl";
import { PageHeader } from "../../hub-nav";
import { btnPrimary, btnSecondary, card, cardTitle, pageWide, subTab, th } from "../../_ui/look";
import { loadPosition, recordOutcome, savePosition } from "../actions";
import { Menu, Toasts, type Toast } from "./bits";
import { DialSession, type Job } from "./session";
import { GhlPanel, PipelinePanel, UploadPanel, type Candidate, type GhlSeed, type PipelineSeed, type UploadSeed } from "./sources";

export type SourceKind = "pipeline" | "upload" | "ghl";
const SOURCES: { key: SourceKind; label: string }[] = [
  { key: "pipeline", label: "Pipeline" },
  { key: "upload", label: "Upload list" },
  { key: "ghl", label: "GHL contacts" },
];
const SKIP_DAYS = [0, 1, 3, 7, 30];
const SKIP_LABEL = (d: number) => `${d} day${d === 1 ? "" : "s"}`;

/** Playground seeds: a source already loaded, an upload mid-preview, or a session mid-call. */
export type DialerSeed = {
  source?: SourceKind;
  pipeline?: PipelineSeed;
  upload?: UploadSeed;
  ghl?: GhlSeed;
  session?: { sourceKey: string; label: string; queue: DialContact[]; index: number; done: string[]; notes?: Record<string, GhlNote[]> };
};

type Session = { sourceKey: string; label: string; queue: DialContact[]; index: number; done: string[] };

export function DialerView({
  outcomes,
  lists,
  smartLists,
  ghlConnected,
  now: serverNow,
  seed,
}: {
  outcomes: Outcome[];
  lists: ListInfo[];
  smartLists: SmartList[];
  ghlConnected: boolean;
  now?: number;
  seed?: DialerSeed;
}) {
  const [now] = useState(() => serverNow ?? Date.now());
  const [source, setSource] = useState<SourceKind>(seed?.source ?? "pipeline");
  const [candidates, setCandidates] = useState<Partial<Record<SourceKind, Candidate | null>>>({});
  const [skipDays, setSkipDays] = useState(1);
  const [session, setSession] = useState<Session | null>(seed?.session ?? null);
  const [paused, setPaused] = useState<Session | null>(null);
  const [saved, setSaved] = useState<{ key: string; done: string[] } | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const jobId = useRef(0);

  const toast = useCallback((text: string, tone: Toast["tone"] = "err", action?: Toast["action"]) => setToasts((t) => [...t.slice(-2), { id: ++jobId.current, text, tone, action }]), []);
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

  // Where this source left off last time.
  useEffect(() => {
    if (!cand) return;
    const key = cand.sourceKey;
    let live = true;
    loadPosition(key)
      .then((r) => live && "done" in r && setSaved({ key, done: r.done }))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [cand]);
  const resumeAt = q && cand && saved?.key === cand.sourceKey ? resumeIndex(q.queue, saved.done) : 0;
  const pausedHere = paused && cand && paused.sourceKey === cand.sourceKey ? paused : null;

  function start(fresh: boolean) {
    if (!q || !cand) return;
    if (pausedHere && !fresh) {
      setSession(pausedHere);
      setPaused(null);
      return;
    }
    const done = fresh ? [] : saved?.key === cand.sourceKey ? saved.done : [];
    if (fresh) savePosition(cand.sourceKey, []).catch(() => {});
    setPaused(null);
    setSession({ sourceKey: cand.sourceKey, label: cand.label, queue: q.queue, index: fresh ? 0 : resumeIndex(q.queue, done), done });
  }

  /** Move past the current contact and remember it as done for this source. */
  const advance = useCallback((s: Session) => {
    const cur = s.queue[s.index];
    const done = cur && !s.done.includes(cur.key) ? [...s.done, cur.key] : s.done;
    const next = { ...s, done, index: Math.min(s.index + 1, s.queue.length) };
    setSession(next);
    setSaved({ key: s.sourceKey, done });
    savePosition(s.sourceKey, done).catch(() => {});
    return next;
  }, []);

  /** Save one outcome; two quiet retries, then it waits in "not synced" for a Retry. */
  const run = useCallback(
    async (job: Job): Promise<void> => {
      let error = "";
      for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt) await new Promise((res) => setTimeout(res, 2000 * attempt));
        const r = await recordOutcome({ key: job.contact.key, contactId: job.contact.contactId, outcomeId: job.outcomeId, note: job.note }).catch((e: unknown) => ({
          error: e instanceof Error ? e.message : "Couldn't reach the server",
        }));
        if (!("error" in r)) {
          setJobs((js) => js.filter((j) => j.id !== job.id));
          // An uploaded row now has a GHL contact: the session keeps it.
          if (r.contactId && r.contactId !== job.contact.contactId)
            setSession((s) => s && { ...s, queue: s.queue.map((c) => (c.key === job.contact.key ? { ...c, contactId: r.contactId } : c)) });
          return;
        }
        error = r.error;
      }
      setJobs((js) => js.map((j) => (j.id === job.id ? { ...j, state: "failed", error } : j)));
      toast(`${job.contact.name}: ${error}`);
    },
    [toast],
  );

  const retry = useCallback(() => {
    const again = jobs.filter((j) => j.state === "failed").map((j) => ({ ...j, state: "saving" as const, error: undefined }));
    if (!again.length) return;
    setJobs((js) => js.map((j) => again.find((a) => a.id === j.id) ?? j));
    again.forEach((j) => run(j));
  }, [jobs, run]);

  const onOutcome = useCallback(
    (outcomeId: string, note: string) => {
      if (!session) return;
      const contact = session.queue[session.index];
      if (!contact) return;
      const job: Job = { id: ++jobId.current, contact, outcomeId, note, state: "saving" };
      setJobs((js) => [...js, job]);
      advance(session);
      run(job);
    },
    [session, advance, run],
  );
  const onSkip = useCallback(() => session && advance(session), [session, advance]);

  const header = (
    <PageHeader
      active="dialer"
      title="Dialer"
      tools={
        <a href="/admin/dialer/launch" className={`${btnSecondary} max-sm:px-2.5`}>
          Open My Dialer
        </a>
      }
      tabs={
        !session && (
          <div className="px-4 sm:px-6 lg:px-8">
            <nav aria-label="Call list source" className="-mb-px flex gap-6 overflow-x-auto [scrollbar-width:none]">
              {SOURCES.map((s) => (
                <button key={s.key} type="button" aria-current={source === s.key ? "page" : undefined} onClick={() => setSource(s.key)} className={subTab(source === s.key)}>
                  {s.label}
                </button>
              ))}
            </nav>
          </div>
        )
      }
    />
  );

  if (session)
    return (
      <>
        {header}
        <DialSession
          label={session.label}
          queue={session.queue}
          index={session.index}
          doneCount={session.done.length}
          outcomes={outcomes}
          canSave={ghlConnected}
          now={now}
          jobs={jobs}
          seedNotes={seed?.session?.notes}
          onOutcome={onOutcome}
          onSkip={onSkip}
          onPause={() => {
            setPaused(session);
            setSession(null);
          }}
          onEnd={() => {
            if (session.done.length && !window.confirm("End this session? Next time this list starts from the top.")) return;
            savePosition(session.sourceKey, []).catch(() => {});
            setSaved({ key: session.sourceKey, done: [] });
            setPaused(null);
            setSession(null);
          }}
          onRetry={retry}
        />
        <Toasts toasts={toasts} dismiss={dismiss} />
      </>
    );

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
      {q && q.queue.length > 0 && (pausedHere || resumeAt > 0) ? (
        <>
          <button type="button" className={btnSecondary} onClick={() => start(true)}>
            Start over
          </button>
          <button type="button" className={btnPrimary} onClick={() => start(false)}>
            Resume
          </button>
        </>
      ) : (
        <button type="button" className={btnPrimary} disabled={!q?.queue.length} onClick={() => start(false)}>
          Start dialing
        </button>
      )}
    </>
  );

  return (
    <>
      {header}
      <main className={`${pageWide} flex flex-col gap-4`}>
        <div hidden={source !== "pipeline"}>
          <PipelinePanel seed={seed?.pipeline} onLoaded={report.pipeline} onError={onError} tools={source === "pipeline" && tools} />
        </div>
        <div hidden={source !== "upload"}>
          <UploadPanel lists={lists} seed={seed?.upload} onLoaded={report.upload} onError={onError} tools={source === "upload" && tools} />
        </div>
        <div hidden={source !== "ghl"}>
          <GhlPanel connected={ghlConnected} smartLists={smartLists} seed={seed?.ghl} onLoaded={report.ghl} onError={onError} tools={source === "ghl" && tools} />
        </div>

        {q && cand && (
          <section className={card} aria-label="Queue">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-line px-4 py-3">
              <h2 className={cardTitle}>{q.queue.length.toLocaleString()} to call</h2>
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
      <div className={`hidden grid-cols-[minmax(0,1.3fr)_150px_minmax(0,1fr)_130px] gap-4 border-b border-line px-4 py-2 md:grid ${th}`}>
        <span>Name</span>
        <span>Phone</span>
        <span>Where</span>
        <span>Last called</span>
      </div>
      <ul className="divide-y divide-line">
        {queue.slice(0, limit).map((c) => (
          <li key={c.key} className="grid gap-x-4 gap-y-0.5 px-4 py-2.5 md:grid-cols-[minmax(0,1.3fr)_150px_minmax(0,1fr)_130px] md:items-center">
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-ink">{c.name}</div>
              {c.tags.length > 0 && (
                <div className="mt-0.5 flex gap-1 overflow-hidden">
                  {c.tags.slice(0, 3).map((t) => (
                    <span key={t} className="shrink-0 rounded-full bg-ink/[0.05] px-1.5 py-px text-[11px] text-ink/65">
                      {t}
                    </span>
                  ))}
                  {c.tags.length > 3 && <span className="text-[11px] text-muted">+{c.tags.length - 3}</span>}
                </div>
              )}
            </div>
            <div className="hidden text-sm tabular-nums text-ink/80 md:block">{c.phone ? fmtPhone(c.phone) : "—"}</div>
            <div className="hidden truncate text-sm text-muted md:block">{c.stage ?? c.address ?? "—"}</div>
            <div className="hidden text-sm text-muted md:block">{last(c)}</div>
            <div className="truncate text-xs text-muted md:hidden">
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
