"use client";

// THC's Control Center (src/app/admin/control-center.tsx), named Dashboard here and rebuilt on GHL: one monitor
// for every Pipeline board's conversations. THC's REsimpli lead KPIs, queues and touch bars are not ported.
import Link from "next/link";
import type { DashboardData, DashboardBoard } from "@/lib/hub/dashboard";
import { boardOf } from "@/lib/hub/boards";
import { ago } from "@/lib/hub/format";
import { PageHeader, RefreshButton } from "../hub-nav";
import { BuyerHeaderTools } from "../pipeline/_ui/buyer-header-tools";
import { GhlNotice } from "../pipeline/_ui/ghl-notice";
import { card, cardTitle, pageWide, pill, statLabel, statValue } from "../_ui/look";

const inboxHref = (b: DashboardBoard, id?: string) => `${boardOf(b.key).route}?tab=inbox${id ? `&c=${encodeURIComponent(id)}` : ""}`;

export function DashboardView({ data, now }: { data: DashboardData; now: number }) {
  const { connected, boards } = data;
  const totalWaiting = boards.reduce((n, b) => n + b.unanswered, 0);
  const totalPositive = boards.reduce((n, b) => n + b.positive.length, 0);

  return (
    <div className="min-h-screen bg-canvas">
      <PageHeader active="dashboard" tools={<BuyerHeaderTools allBoards actions={<RefreshButton title="Refresh from GHL" />} />} />

      <main className={`${pageWide} space-y-6`}>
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

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
          <div className="grid content-start gap-4 md:grid-cols-2">
            {boards.map((b) => (
              <BoardCard key={b.key} board={b} connected={connected} />
            ))}
          </div>

          <Card className="self-start">
            <div className="flex items-center gap-2 border-b border-line px-4 py-3">
              <h2 className={cardTitle}>Positive replies</h2>
              <span className={pill("gray")}>{totalPositive}</span>
              <span className="ml-auto text-xs text-muted">{totalWaiting} waiting across all pipelines</span>
            </div>
            <ul className="max-h-[640px] divide-y divide-line overflow-auto">
              {boards
                .flatMap((b) => b.positive.map((r) => ({ r, b })))
                .sort((x, y) => y.r.at - x.r.at)
                .map(({ r, b }) => (
                  <li key={`${b.key}:${r.id}`}>
                    <Link href={inboxHref(b, r.id)} className="flex items-start gap-3 px-4 py-3 text-sm hover:bg-canvas/60">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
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
        <Link href={meta.route + "?tab=pipeline"} className={`${cardTitle} hover:text-navy`}>
          {meta.label}
        </Link>
        <span className="text-xs text-muted tabular-nums">{open} open</span>
        <Link
          href={inboxHref(b)}
          title="Open cards whose latest message wants an answer"
          className={`ml-auto tabular-nums ${pill(b.unanswered ? "amber" : "green")}`}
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
        <ul className="space-y-2.5 px-4 py-4">
          {b.stages.map((s) => (
            <li key={s.name} className="grid grid-cols-[minmax(0,9rem)_1fr_2.5rem] items-center gap-3 text-sm">
              <span className="truncate text-muted" title={s.name}>
                {s.name}
              </span>
              <span className="h-1.5 overflow-hidden rounded-full bg-ink/[0.05]">
                <span className="block h-full rounded-full bg-navy/70" style={{ width: `${s.count ? Math.max(4, (s.count / max) * 100) : 0}%` }} />
              </span>
              <span className="text-right font-medium tabular-nums">{s.count}</span>
            </li>
          ))}
        </ul>
      )}
      {b.positive.length > 0 && (
        <div className="border-t border-line px-4 py-2.5">
          <div className="mb-1.5 text-xs font-medium text-muted">Positive replies</div>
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
  return <section className={`overflow-hidden ${card} ${className}`}>{children}</section>;
}

function Kpi(p: { label: string; value: number; sub: string; tone?: "good" | "warn"; tip: string; href: string }) {
  const tone = p.tone === "warn" ? "text-amber-600" : "text-ink";
  return (
    <Link
      href={p.href}
      title={p.tip}
      className={`${card} px-4 py-4 text-left transition-colors hover:border-ink/15`}
    >
      <div className={statLabel}>{p.label}</div>
      <div className={`${statValue} ${tone}`}>{p.value}</div>
      <div className="mt-0.5 text-xs text-muted">{p.sub}</div>
    </Link>
  );
}
