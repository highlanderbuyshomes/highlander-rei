// Copied from the THC admin (src/app/admin/tasks/tasks-view.tsx), without the transaction-coordinator tab; adds a board filter.
"use client";

import { useMemo, useState, useTransition } from "react";
import { BOARDS, boardOf, type BoardKey } from "@/lib/hub/boards";
import type { Task } from "@/lib/hub/tasks";
import type { AppUser as User } from "@/lib/hub/users";
import { PageHeader, RefreshButton } from "../hub-nav";
import { BuyerHeaderTools } from "../pipeline/_ui/buyer-header-tools";
import { deleteTask, reassignTask, setTaskStatus } from "./actions";
import { TaskDialog, type TaskDraft } from "./task-dialog";
import { btnPrimary, card, pageWide, statLabel, statValue, th } from "../_ui/look";
import { Menu } from "../dialer/_ui/bits";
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
      <PageHeader active="tasks" tools={<BuyerHeaderTools allBoards actions={<RefreshButton title="Refresh" />} />} />

      <main className={`${pageWide} space-y-6`}>
        <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Pending" value={pending.length} />
          <Stat label="Overdue" value={overdue} dot={overdue ? "bg-red-500" : undefined} />
          <Stat label="Due today" value={dueToday} dot={dueToday ? "bg-amber-500" : undefined} />
          <Stat label="Completed · 7d" value={doneWeek} />
        </section>

        <section className={`overflow-hidden ${card}`}>
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
            <Menu
              icon="clock"
              title="Show"
              label={view === "pending" ? `Pending · ${pending.length}` : `Completed · ${done.length}`}
              value={[view]}
              options={[
                { value: "pending", label: "Pending", hint: String(pending.length) },
                { value: "done", label: "Completed", hint: String(done.length) },
              ]}
              onChange={([v]) => setView(v as "pending" | "done")}
            />
            <Menu
              icon="board"
              title="Board"
              label={board === "all" ? "All boards" : boardOf(board).label}
              value={[board]}
              options={[{ value: "all", label: "All boards" }, ...BOARDS.map((b) => ({ value: b.key, label: b.label }))]}
              onChange={([v]) => setBoard(v as BoardKey | "all")}
            />
            <Menu
              icon="users"
              title="Assigned to"
              label={who === "all" ? "Everyone" : (userName.get(who)?.split(" ")[0] ?? "Everyone")}
              value={[who]}
              options={[{ value: "all", label: "Everyone", hint: String(countFor("all")) }, ...users.map((u) => ({ value: u.id, label: u.name, hint: String(countFor(u.id)) }))]}
              onChange={([v]) => setWho(v)}
            />
            <div className="relative w-full max-sm:order-last sm:ml-auto sm:w-56">
              <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" aria-hidden>
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search tasks"
                aria-label="Search tasks"
                className="h-9 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-base outline-none transition focus:border-navy/40 focus:ring-2 focus:ring-navy/15 sm:text-sm"
              />
            </div>
            <button onClick={() => setDraft({ scope: board === "all" ? undefined : board })} className={`${btnPrimary} max-sm:ml-auto`}>
              + New task
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="stack w-full text-sm sm:min-w-[860px]">
              <thead className={`bg-canvas/60 text-left ${th}`}>
                <tr className="border-b border-line">
                  <th className="w-10 px-4 py-2" />
                  <th className="px-2 py-2.5 font-medium">Task</th>
                  <th className="px-2 py-2.5 font-medium">Contact</th>
                  <th className="px-2 py-2.5 font-medium">Assigned to</th>
                  <th className="px-2 py-2.5 font-medium">{view === "done" ? "Completed" : "Due"}</th>
                  <th className="px-2 py-2.5 font-medium">Created by</th>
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

function Stat({ label, value, dot }: { label: string; value: number; dot?: string }) {
  return (
    <div className={`${card} px-4 py-3.5 sm:py-4`}>
      <div className={`flex items-center gap-1.5 ${statLabel}`}>
        {label}
        {dot && <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden />}
      </div>
      <div className={statValue}>{value}</div>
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
    <tr className={`group align-top transition-colors hover:bg-canvas/60 ${pending ? "opacity-50" : ""}`}>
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
        <span className="mt-1 inline-block rounded-full bg-ink/[0.05] px-2 py-0.5 text-[11px] font-medium text-ink/60">{boardOf(t.scope).label}</span>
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
          <span className="font-medium text-teal-600">{t.completedAt ? shortDate(new Date(t.completedAt)) : "Done"}</span>
        ) : (
          <span className={late ? "font-semibold text-red-600" : t.due === today ? "font-semibold text-amber-600" : "text-ink/70"}>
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
