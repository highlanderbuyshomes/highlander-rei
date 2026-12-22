"use client";

// THC's Control Center (src/app/admin/control-center.tsx), named Dashboard here and rebuilt on GHL: one monitor
// for every Pipeline board's conversations. THC's REsimpli lead KPIs, queues and touch bars are not ported.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { DashboardData, DashboardBoard } from "@/lib/hub/dashboard";
import { boardOf } from "@/lib/hub/boards";
import { ago } from "@/lib/hub/format";
import { AdminNav } from "../hub-nav";
import { BuyerHeaderTools } from "../pipeline/_ui/buyer-header-tools";
import { GhlNotice } from "../pipeline/_ui/ghl-notice";

const inboxHref = (b: DashboardBoard, id?: string) => `${boardOf(b.key).route}?tab=inbox${id ? `&c=${encodeURIComponent(id)}` : ""}`;

export function DashboardView({ data, now }: { data: DashboardData; now: number }) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const { connected, boards } = data;
  const totalWaiting = boards.reduce((n, b) => n + b.unanswered, 0);
  const totalPositive = boards.reduce((n, b) => n + b.positive.length, 0);

  return (
    <div className="min-h-screen bg-canvas">
      <header className="bg-navy text-white">
        <div className="mx-auto flex max-w-[1800px] items-center gap-3 px-4 py-3 sm:px-6">
          <AdminNav active="dashboard" />
          <div className="ml-auto flex items-center gap-2 text-sm">
            <BuyerHeaderTools
              allBoards
              actions={
                <button
                  onClick={() => startRefresh(() => router.refresh())}
                  disabled={refreshing}
                  title="Refresh from GHL"
                  aria-label="Refresh"
                  className="rounded-md p-1.5 hover:bg-white/10 disabled:opacity-60"
                >
                  <svg viewBox="0 0 24 24" className={`h-5 w-5 ${refreshing ? "animate-spin" : ""}`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                    <path d="M21 3v6h-6" />
                  </svg>
                </button>
              }
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1800px] space-y-5 px-4 py-5 sm:px-6">
        {!connected && (
          <Card>
            <GhlNotice status={{ connected: false, error: null }} what="the dashboard" />
          </Card>
        )}

        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {boards.map((b) => (
            <Kpi
              key={b.key}
              href={inboxHref(b)}
              label={boardOf(b.key).label}
              value={b.unanswered}
              sub={`waiting · ${b.positive.length} positive`}
              tone={!connected || b.error ? undefined : b.unanswered ? "warn" : "good"}
              tip={`${boardOf(b.key).label}: open cards whose latest message wants an answer`}
            />
          ))}
        </section>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
          <div className="grid content-start gap-5 md:grid-cols-2">
            {boards.map((b) => (
              <BoardCard key={b.key} board={b} connected={connected} />
            ))}
          </div>

          <Card className="self-start">
            <div className="flex items-center gap-2 border-b border-line px-4 py-3">
              <h2 className="font-semibold">Positive replies</h2>
              <span className="rounded-full bg-canvas px-1.5 py-0.5 text-xs tabular-nums">{totalPositive}</span>
              <span className="ml-auto text-xs text-muted">{totalWaiting} waiting across all pipelines</span>
            </div>
            <ul className="max-h-[640px] divide-y divide-line overflow-auto">
              {boards
                .flatMap((b) => b.positive.map((r) => ({ r, b })))
                .sort((x, y) => y.r.at - x.r.at)
                .map(({ r, b }) => (
                  <li key={`${b.key}:${r.id}`}>
                    <Link href={inboxHref(b, r.id)} className="flex items-start gap-3 px-4 py-2.5 text-sm hover:bg-canvas/70">
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                      <span className="min-w-0 flex-1">
                        <span className="flex justify-between gap-2">
                          <span className="truncate font-medium">{r.name}</span>
                          <span className="shrink-0 text-xs text-muted">{ago(r.at, now)}</span>
                        </span>
                        <span className="block truncate text-xs text-muted">
                          <span className="font-medium text-navy">{boardOf(b.key).label}</span> · {r.text}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              {!totalPositive && <li className="px-4 py-10 text-center text-sm text-muted">{connected ? "No positive replies waiting" : "Connect GHL to see replies"}</li>}
            </ul>
          </Card>
        </div>
      </main>
    </div>
  );
}

function BoardCard({ board: b, connected }: { board: DashboardBoard; connected: boolean }) {
  const meta = boardOf(b.key);
  const open = b.stages.reduce((n, s) => n + s.count, 0);
  const max = Math.max(1, ...b.stages.map((s) => s.count));
  return (
    <Card>
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <Link href={meta.route + "?tab=pipeline"} className="font-semibold hover:text-navy hover:underline">
          {meta.label}
        </Link>
        <span className="text-xs text-muted tabular-nums">{open} open</span>
        <Link
          href={inboxHref(b)}
          title="Open cards whose latest message wants an answer"
          className={`ml-auto rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ring-1 ${
            b.unanswered ? "bg-amber-50 text-amber-700 ring-amber-600/15" : "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
          }`}
        >
          {b.unanswered} unanswered
        </Link>
      </div>
      {b.error ? (
        <div className="flex min-h-40">
          <GhlNotice status={{ connected: true, error: b.error }} what="this card" />
        </div>
      ) : !b.stages.length ? (
        <div className="px-4 py-10 text-center text-sm text-muted">{connected ? "No stages in this pipeline" : "GHL not connected"}</div>
      ) : (
        <ul className="space-y-2 px-4 py-3">
          {b.stages.map((s) => (
            <li key={s.name} className="grid grid-cols-[minmax(0,9rem)_1fr_2.5rem] items-center gap-3 text-sm">
              <span className="truncate text-muted" title={s.name}>
                {s.name}
              </span>
              <span className="h-1.5 overflow-hidden rounded-full bg-navy/[0.07]">
                <span className="block h-full rounded-full bg-gradient-to-r from-gold to-amber-400" style={{ width: `${s.count ? Math.max(4, (s.count / max) * 100) : 0}%` }} />
              </span>
              <span className="text-right font-medium tabular-nums">{s.count}</span>
            </li>
          ))}
        </ul>
      )}
      {b.positive.length > 0 && (
        <div className="border-t border-line px-4 py-2.5">
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Positive replies</div>
          <ul className="space-y-1">
            {b.positive.slice(0, 3).map((r) => (
              <li key={r.id} className="truncate text-sm">
                <Link href={inboxHref(b, r.id)} className="font-medium hover:text-navy hover:underline">
                  {r.name}
                </Link>
                <span className="text-muted"> · {r.text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`overflow-hidden rounded-xl border border-line bg-white shadow-sm ${className}`}>{children}</section>;
}

function Kpi(p: { label: string; value: number; sub: string; tone?: "good" | "warn"; tip: string; href: string }) {
  const tone = p.tone === "warn" ? "text-amber-600" : p.tone === "good" ? "text-emerald-600" : "text-ink";
  return (
    <Link
      href={p.href}
      title={p.tip}
      className="relative overflow-hidden rounded-2xl border border-line bg-white px-4 py-3.5 text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition hover:border-gold hover:shadow-md"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent" />
      <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{p.label}</div>
      <div className={`mt-1.5 font-mono text-[28px] font-semibold leading-none tracking-tight ${tone}`}>{p.value}</div>
      <div className="mt-1 text-xs text-muted">{p.sub}</div>
    </Link>
  );
}
