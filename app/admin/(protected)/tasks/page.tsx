import type { Metadata } from "next";
import { connection } from "next/server";
import { requireHubAdmin } from "@/lib/hub/auth";
import { clock } from "@/lib/hub/format";
import { listTasks } from "@/lib/hub/tasks";
import { listTeam } from "@/lib/hub/users";
import { TasksView } from "./tasks-view";

export const metadata: Metadata = { title: "Tasks | Highlander REI" };

/** THC's Tasks page (src/app/admin/tasks/page.tsx) without the transaction-coordinator tab: every board's tasks, filtered by board. */
export default async function TasksPage() {
  const me = await requireHubAdmin();
  await connection();
  const [tasks, users] = await Promise.all([listTasks({ doneDays: null, scope: "all" }), listTeam()]);
  return <TasksView {...clock()} users={users} tasks={tasks} viewerId={users.some((u) => u.id === me.userId) ? me.userId : null} />;
}
