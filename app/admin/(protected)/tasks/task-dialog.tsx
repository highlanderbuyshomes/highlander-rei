"use client";

// Copied from the THC admin (src/app/admin/task-dialog.tsx). THC linked a REsimpli lead; here a task names
// its contact or property by hand and picks which Pipeline board it belongs to.
import { useEffect, useRef, useState, useTransition } from "react";
import { BOARDS, type BoardKey } from "@/lib/hub/boards";
import type { Task } from "@/lib/hub/tasks";
import type { AppUser } from "@/lib/hub/users";
import { createTask, updateTask } from "./actions";
import { AssigneeChips } from "./assignees";
import { DueDatePicker } from "./due-date-picker";

/** New task (optionally on a board), or `edit` to change an existing task. */
export type TaskDraft = { edit?: Task; scope?: BoardKey };

export function TaskDialog(p: { draft: TaskDraft | null; onClose: () => void; users: AppUser[]; viewerId: string | null; today: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const d = p.draft;
  useEffect(() => {
    if (d && !ref.current?.open) ref.current?.showModal();
    if (!d && ref.current?.open) ref.current.close();
  }, [d]);

  return (
    <dialog ref={ref} onClose={p.onClose} className="m-auto max-h-[calc(100dvh-24px)] w-[min(440px,calc(100vw-24px))] rounded-xl p-0 shadow-xl">
      {d && <TaskForm key={d.edit?.id ?? "new"} {...p} draft={d} />}
    </dialog>
  );
}

function TaskForm(p: { draft: TaskDraft; onClose: () => void; users: AppUser[]; viewerId: string | null; today: string }) {
  const t = p.draft.edit;
  const [pending, start] = useTransition();
  const [scope, setScope] = useState<BoardKey>(p.draft.scope ?? "sellers");
  const [assignees, setAssignees] = useState<string[]>(() => {
    if (t) return t.assigneeIds;
    const id = p.viewerId ?? p.users[0]?.id;
    return id ? [id] : [];
  });
  const field = "w-full rounded-lg border border-line px-3 py-2 text-base outline-none focus:border-navy sm:text-sm";

  return (
    <form
      action={(f) =>
        start(async () => {
          await (t ? updateTask(f) : createTask(f));
          p.onClose();
        })
      }
      className="space-y-3 p-5"
    >
      <h3 className="font-semibold">{t ? "Edit task" : "New task"}</h3>
      {t && <input type="hidden" name="taskId" value={t.id} />}
      <input type="hidden" name="scope" value={scope} />
      <input name="title" required defaultValue={t?.title} placeholder="Task" autoFocus={!t} className={field} />
      {!t && (
        <div>
          <div className="mb-1 text-xs font-medium text-muted">Board</div>
          <div className="flex flex-wrap gap-1.5">
            {BOARDS.map((b) => (
              <button
                key={b.key}
                type="button"
                onClick={() => setScope(b.key)}
                aria-pressed={scope === b.key}
                className={`rounded-full border px-3 py-1 text-sm transition-colors ${scope === b.key ? "border-navy/30 bg-navy/[0.06] font-medium text-navy" : "border-line text-ink/75 hover:bg-canvas hover:text-ink"}`}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>
      )}
      <div>
        <div className="mb-1 text-xs font-medium text-muted">Contact or property</div>
        <div className="grid gap-2 sm:grid-cols-2">
          <input name="leadName" defaultValue={t?.leadName ?? ""} placeholder="Name" className={field} />
          <input name="leadAddress" defaultValue={t?.leadAddress ?? ""} placeholder="Address" className={field} />
        </div>
      </div>
      <AssigneeChips users={p.users} value={assignees} onChange={setAssignees} />
      <div className="flex items-start gap-3">
        <DueDatePicker name="due" defaultValue={t?.due ?? p.today} today={p.today} />
        <label className="flex h-10 shrink-0 items-center gap-2 text-sm">
          <input type="checkbox" name="priority" value="high" defaultChecked={t ? t.priority === "high" : false} className="accent-navy" />
          High priority
        </label>
      </div>
      <textarea name="notes" rows={2} defaultValue={t?.notes} placeholder="Notes" className={field} />
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={p.onClose} className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-canvas">
          Cancel
        </button>
        <button disabled={pending} className="inline-flex h-9 items-center rounded-lg bg-navy px-3.5 text-sm font-medium text-white hover:bg-navy-deep disabled:opacity-50">
          {pending ? "Saving…" : t ? "Save" : "Assign"}
        </button>
      </div>
    </form>
  );
}
