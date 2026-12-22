// Copied from the THC admin (src/app/admin/tasks/tasks-view.tsx), without the transaction-coordinator tab; adds a board filter.
"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BOARDS, boardOf, type BoardKey } from "@/lib/hub/boards";
import type { Task } from "@/lib/hub/tasks";
import type { AppUser as User } from "@/lib/hub/users";
import { initials } from "@/lib/hub/format";
import { AdminNav } from "../hub-nav";
import { BuyerHeaderTools } from "../pipeline/_ui/buyer-header-tools";
import { deleteTask, reassignTask, setTaskStatus } from "./actions";
import { TaskDialog, type TaskDraft } from "./task-dialog";
import { AssigneeMenu } from "./assignees";

const DAY = 86_400_000;

export function TasksView(props: {
  now: number;
  today: string;
  users: User[];
  tasks: Task[];
  viewerId: string | null;
}) {
  const { users, tasks, viewerId, now, today } = props;
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [board, setBoard] = useState<BoardKey | "all">("all");
  const [view, setView] = useState<"pending" | "done">("pending");
  const [who, setWho] = useState<string>(viewerId ?? "all");
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState<TaskDraft | null>(null);
  const userName = useMemo(() => new Map(users.map((u) => [u.id, u.name])), [users]);

  const inBoard = tasks.filter((t) => board === "all" || t.scope === board);
  const pending = inBoard.filter((t) => t.status === "open");
  const done = inBoard.filter((t) => t.status === "done");
  const overdue = pending.filter((t) => t.due < today).length;
  const dueToday = pending.filter((t) => t.due === today).length;
  const doneWeek = done.filter((t) => (t.completedAt ?? 0) > now - 7 * DAY).length;

  const base = view === "pending" ? pending : done;
  const needle = q.trim().toLowerCase();
  const shown = base
    .filter((t) => who === "all" || t.assigneeIds.includes(who))
    .filter((t) => !needle || [t.title, t.notes, t.leadName, t.leadAddress].some((s) => s?.toLowerCase().includes(needle)))
    .sort((a, b) =>
      view === "done"
        ? (b.completedAt ?? 0) - (a.completedAt ?? 0)
        : a.due.localeCompare(b.due) || (a.priority === b.priority ? 0 : a.priority === "high" ? -1 : 1) || a.createdAt - b.createdAt,
    );
  const countFor = (id: string) => base.filter((t) => id === "all" || t.assigneeIds.includes(id)).length;

  return (
    <div className="min-h-screen bg-canvas">
      <header className="bg-navy text-white">
        <div className="mx-auto flex max-w-[1800px] items-center gap-3 px-4 py-3 sm:px-6">
          <AdminNav active="tasks" />
          <div className="ml-auto flex items-center gap-2 text-sm">
            <BuyerHeaderTools
              allBoards
              actions={
                <button
                  onClick={() => startRefresh(() => router.refresh())}
                  disabled={refreshing}
                  title="Refresh"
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
        <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Pending" value={pending.length} />
          <Stat label="Overdue" value={overdue} tone={overdue ? "text-red-600" : "text-emerald-600"} />
          <Stat label="Due today" value={dueToday} tone={dueToday ? "text-amber-600" : undefined} />
          <Stat label="Completed · 7d" value={doneWeek} tone="text-emerald-600" />
        </section>

        <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
            <div className="flex rounded-md bg-canvas p-0.5 text-sm">
              {(
                [
                  ["pending", "Pending", pending.length],
                  ["done", "Completed", done.length],
                ] as const
              ).map(([v, label, n]) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={`flex items-center gap-1.5 rounded px-3 py-1 ${view === v ? "bg-white font-medium shadow-sm" : "text-muted"}`}
                >
                  {label}
                  <span className="text-xs tabular-nums text-muted">{n}</span>
                </button>
              ))}
            </div>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search"
              className="order-last w-full rounded-md border border-line px-2.5 py-1.5 text-base outline-none focus:border-navy sm:order-none sm:w-56 sm:py-1 sm:text-sm"
            />
            <button
              onClick={() => setDraft({ scope: board === "all" ? undefined : board })}
              className="ml-auto rounded-md bg-gold px-3 py-1.5 text-sm font-semibold text-navy-deep hover:brightness-95"
            >
              + New task
            </button>
          </div>

          <div className="no-scrollbar flex gap-1.5 overflow-x-auto border-b border-line px-4 py-2">
            {([["all", "All"], ...BOARDS.map((b) => [b.key, b.label] as const)] as const).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setBoard(k)}
                className={`shrink-0 rounded-md px-3 py-1 text-xs font-medium transition-colors ${board === k ? "bg-ink text-white" : "bg-canvas text-ink/70 hover:text-ink"}`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="no-scrollbar flex gap-1.5 overflow-x-auto border-b border-line px-4 py-2">
            {[{ id: "all", name: "Everyone" }, ...users].map((u) => {
              const on = who === u.id;
              return (
                <button
                  key={u.id}
                  onClick={() => setWho(u.id)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full border py-1 pl-1 pr-3 text-xs sm:py-0.5 sm:pl-0.5 sm:pr-2.5 transition-colors ${
                    on ? "border-navy bg-navy text-white" : "border-line text-ink hover:border-navy/40"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-semibold ${
                      on ? "bg-gold text-navy-deep" : "bg-canvas text-navy"
                    }`}
                  >
                    {u.id === "all" ? "★" : initials(u.name)}
                  </span>
                  {u.id === "all" ? u.name : u.name.split(" ")[0]}
                  <span className={`tabular-nums ${on ? "text-white/70" : "text-muted"}`}>{countFor(u.id)}</span>
                </button>
              );
            })}
          </div>

          <div className="overflow-x-auto">
            <table className="stack w-full text-sm sm:min-w-[860px]">
              <thead className="text-left text-xs uppercase tracking-wide text-muted">
                <tr className="border-b border-line">
                  <th className="w-10 px-4 py-2" />
                  <th className="px-2 py-2 font-medium">Task</th>
                  <th className="px-2 py-2 font-medium">Contact</th>
                  <th className="px-2 py-2 font-medium">Assigned to</th>
                  <th className="px-2 py-2 font-medium">{view === "done" ? "Completed" : "Due"}</th>
                  <th className="px-2 py-2 font-medium">Created by</th>
                  <th className="w-10 px-4 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((t) => (
                  <Row key={t.id} t={t} users={users} userName={userName} today={today} onEdit={() => setDraft({ edit: t })} />
                ))}
                {!shown.length && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-muted">
                      Nothing here
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <TaskDialog draft={draft} onClose={() => setDraft(null)} users={users} viewerId={who === "all" ? viewerId : who} today={today} />
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2 shadow-sm sm:px-4 sm:py-3">
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className={`mt-0.5 text-xl sm:mt-1 sm:text-2xl font-semibold tabular-nums ${tone ?? "text-ink"}`}>{value}</div>
    </div>
  );
}

function shortDate(d: Date) {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Phoenix" });
}

function Row(p: {
  t: Task;
  users: User[];
  userName: Map<string, string>;
  today: string;
  onEdit: () => void;
}) {
  const { t, users, userName, today } = p;
  const [pending, start] = useTransition();
  const done = t.status === "done";
  const late = !done && t.due < today;
  const creator = userName.get(t.createdById);

  return (
    <tr className={`group align-top ${pending ? "opacity-50" : ""}`}>
      <td className="px-4 py-3 max-sm:order-1">
        <input
          type="checkbox"
          checked={done}
          onChange={(e) => start(() => setTaskStatus(t.id, e.target.checked))}
          title={done ? "Reopen" : "Complete"}
          className="check-round"
        />
      </td>
      <td className="max-w-[380px] px-2 py-3 max-sm:order-2 max-sm:min-w-0 max-sm:flex-1 max-sm:basis-[60%]">
        <div className={`flex items-center gap-1.5 ${done ? "text-muted line-through" : "font-medium"}`}>
          {t.priority === "high" && !done && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" title="High priority" />}
          <button type="button" onClick={p.onEdit} title="Edit" className="text-left hover:text-navy hover:underline">
            {t.title}
          </button>
        </div>
        {t.notes && <div className="mt-0.5 line-clamp-2 text-xs text-muted">{t.notes}</div>}
        <span className="mt-1 inline-block rounded bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-muted">{boardOf(t.scope).label}</span>
      </td>
      <td className={`px-2 py-3 max-sm:order-4 max-sm:basis-full max-sm:pl-[34px]! ${t.leadName || t.leadAddress ? "" : "max-sm:hidden"}`}>
        {t.leadName || t.leadAddress ? (
          <div className="max-sm:rounded-lg max-sm:bg-canvas max-sm:px-2.5 max-sm:py-1.5">
            {t.leadName && <div className="font-medium text-navy">{t.leadName}</div>}
            {t.leadAddress && <div className="text-xs text-muted">{t.leadAddress}</div>}
          </div>
        ) : (
          <span className="text-muted">—</span>
        )}
      </td>
      <td className="px-2 py-3 max-sm:order-5 max-sm:pl-[34px]!">
        <AssigneeMenu users={users} value={t.assigneeIds} onChange={(ids) => start(() => reassignTask(t.id, ids))} />
      </td>
      <td className="whitespace-nowrap px-2 py-3 max-sm:order-6 max-sm:ml-auto max-sm:self-center">
        {done ? (
          <span className="font-medium text-emerald-600">{t.completedAt ? shortDate(new Date(t.completedAt)) : "Done"}</span>
        ) : (
          <span className={late ? "font-semibold text-red-600" : "font-medium text-amber-600"}>
            {t.due === today ? "Today" : shortDate(new Date(`${t.due}T12:00:00-07:00`))}
          </span>
        )}
      </td>
      <td className="px-2 py-3 text-muted max-sm:hidden">{creator?.split(" ")[0] ?? "—"}</td>
      <td className="px-4 py-3 text-right max-sm:order-3">
        <button
          onClick={() => start(() => deleteTask(t.id))}
          className="invisible text-muted hover:text-red-600 group-hover:visible max-sm:visible max-sm:p-1.5"
          title="Delete"
          aria-label="Delete"
        >
          ✕
        </button>
      </td>
    </tr>
  );
}
