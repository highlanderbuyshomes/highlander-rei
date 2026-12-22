"use server";

import { revalidatePath } from "next/cache";
import { requireHubAdmin } from "@/lib/hub/auth";
import { addTask, editTask, removeTask, setAssignees, setStatus, TASK_SCOPES, type TaskScope } from "@/lib/hub/tasks";
import { listTeam } from "@/lib/hub/users";

/** Task form fields -> the task columns. Assignees must be real accounts; the signed-in admin is the fallback. */
async function parse(f: FormData, fallbackId: string) {
  const team = new Set((await listTeam()).map((u) => u.id));
  const picked = f.getAll("assigneeId").map(String).filter((id) => team.has(id));
  const due = String(f.get("due") ?? "");
  const scope = String(f.get("scope") ?? "");
  return {
    title: String(f.get("title") ?? "").trim(),
    notes: String(f.get("notes") ?? "").trim(),
    assigneeIds: picked.length ? picked : [fallbackId],
    due: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : new Date().toLocaleDateString("en-CA", { timeZone: "America/Phoenix" }),
    priority: f.get("priority") === "high" ? ("high" as const) : ("normal" as const),
    leadId: null,
    leadName: String(f.get("leadName") ?? "").trim() || null,
    leadAddress: String(f.get("leadAddress") ?? "").trim() || null,
    scope: (TASK_SCOPES as readonly string[]).includes(scope) ? (scope as TaskScope) : ("sellers" as const),
  };
}

export async function createTask(f: FormData) {
  const me = await requireHubAdmin();
  const { scope, ...t } = await parse(f, me.userId);
  if (!t.title) return;
  await addTask({ ...t, createdById: me.userId }, scope);
  revalidatePath("/admin/tasks");
}

export async function updateTask(f: FormData) {
  const me = await requireHubAdmin();
  const t = await parse(f, me.userId); // scope is fixed at creation
  const id = String(f.get("taskId") ?? "");
  if (!id || !t.title) return;
  await editTask(id, t);
  revalidatePath("/admin/tasks");
}

export async function setTaskStatus(id: string, done: boolean) {
  await requireHubAdmin();
  await setStatus(id, done ? "done" : "open");
  revalidatePath("/admin/tasks");
}

export async function reassignTask(id: string, ids: string[]) {
  await requireHubAdmin();
  const team = new Set((await listTeam()).map((u) => u.id));
  const clean = ids.filter((x) => team.has(x));
  if (!clean.length) return;
  await setAssignees(id, clean);
  revalidatePath("/admin/tasks");
}

export async function deleteTask(id: string) {
  await requireHubAdmin();
  await removeTask(id);
  revalidatePath("/admin/tasks");
}
