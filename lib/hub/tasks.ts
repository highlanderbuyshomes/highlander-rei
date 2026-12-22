// Copied from the THC admin's src/lib/tasks.ts. Highlander's table is hub_tasks.
import { ensureSchema, sql } from "./db";

export type Task = {
  id: string;
  title: string;
  notes: string;
  assigneeId: string; // first of assigneeIds
  assigneeIds: string[];
  createdById: string;
  due: string; // YYYY-MM-DD
  priority: "high" | "normal";
  leadId: string | null;
  leadName: string | null;
  leadAddress: string | null;
  status: "open" | "done";
  scope: TaskScope;
  createdAt: number;
  completedAt: number | null;
};

/** Which Pipeline board a task belongs to (the four board keys in boards.ts). */
export type TaskScope = "sellers" | "buyers" | "agents" | "investors";
export const TASK_SCOPES: readonly TaskScope[] = ["sellers", "buyers", "agents", "investors"];

type Row = Record<string, unknown>;

function toTask(r: Row): Task {
  return {
    id: r.id as string,
    title: r.title as string,
    notes: r.notes as string,
    assigneeId: r.assignee_id as string,
    assigneeIds: (r.assignee_ids as string[] | null)?.length ? (r.assignee_ids as string[]) : [r.assignee_id as string],
    createdById: r.created_by_id as string,
    due: r.due as string,
    priority: r.priority as Task["priority"],
    leadId: r.lead_id as string | null,
    leadName: r.lead_name as string | null,
    leadAddress: r.lead_address as string | null,
    status: r.status as Task["status"],
    scope: r.scope as TaskScope,
    createdAt: new Date(r.created_at as string).getTime(),
    completedAt: r.completed_at ? new Date(r.completed_at as string).getTime() : null,
  };
}

/** Open tasks plus completed ones from the last `doneDays` days (all of them when null). */
export async function listTasks({ doneDays = 30, scope = "sellers" }: { doneDays?: number | null; scope?: TaskScope | "all" } = {}) {
  await ensureSchema();
  const rows = await sql`
    SELECT id, title, notes, assignee_id, assignee_ids, created_by_id, to_char(due, 'YYYY-MM-DD') AS due, priority,
           lead_id, lead_name, lead_address, status, scope, created_at, completed_at
    FROM hub_tasks
    WHERE (${scope === "all"} OR scope = ${scope}) AND (status = 'open' OR ${doneDays == null} OR completed_at > now() - make_interval(days => ${doneDays ?? 0}))
    ORDER BY due, created_at`;
  return rows.map(toTask);
}

export async function addTask(t: Omit<Task, "id" | "assigneeId" | "status" | "scope" | "createdAt" | "completedAt">, scope: TaskScope = "sellers") {
  await ensureSchema();
  const id = crypto.randomUUID();
  await sql`
    INSERT INTO hub_tasks (id, title, notes, assignee_id, assignee_ids, created_by_id, due, priority, lead_id, lead_name, lead_address, scope)
    VALUES (${id}, ${t.title}, ${t.notes}, ${t.assigneeIds[0]}, ${t.assigneeIds}, ${t.createdById}, ${t.due},
            ${t.priority}, ${t.leadId}, ${t.leadName}, ${t.leadAddress}, ${scope})`;
  return id;
}

export async function editTask(
  id: string,
  t: Pick<Task, "title" | "notes" | "assigneeIds" | "due" | "priority" | "leadId" | "leadName" | "leadAddress">,
) {
  await sql`
    UPDATE hub_tasks SET title = ${t.title}, notes = ${t.notes}, assignee_id = ${t.assigneeIds[0]}, assignee_ids = ${t.assigneeIds}, due = ${t.due},
           priority = ${t.priority}, lead_id = ${t.leadId}, lead_name = ${t.leadName}, lead_address = ${t.leadAddress}
    WHERE id = ${id}`;
}

export async function setStatus(id: string, status: Task["status"]) {
  await sql`
    UPDATE hub_tasks SET status = ${status}, completed_at = ${status === "done" ? new Date().toISOString() : null}
    WHERE id = ${id}`;
}

export async function setAssignees(id: string, ids: string[]) {
  await sql`UPDATE hub_tasks SET assignee_id = ${ids[0]}, assignee_ids = ${ids} WHERE id = ${id}`;
}

export async function removeTask(id: string) {
  await sql`DELETE FROM hub_tasks WHERE id = ${id}`;
}
