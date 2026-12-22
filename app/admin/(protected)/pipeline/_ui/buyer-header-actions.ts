"use server";

// Copied from the THC admin's src/app/admin/buyer-header-actions.ts: the Pipeline header's bell, tasks and
// calendar. THC's @mentions, hot-buyer and sign-up alerts are left behind (no such tables here); the bell
// lists the board's threads waiting on a reply.
import { requireHubAdmin } from "@/lib/hub/auth";
import { sql } from "@/lib/hub/db";
import { clock } from "@/lib/hub/format";
import { listTasks, setStatus, type Task } from "@/lib/hub/tasks";
import { ghl, ghlConfig, ghlContactUrl, locationUsers } from "@/lib/hub/ghl";
import { BOARDS, boardOf, type BoardKey } from "@/lib/hub/boards";

/** A thread on the board that wants a reply. */
export type BuyerAlert = { id: string; name: string; detail: string; at: number; href: string };
export type BuyerAppt = { id: string; title: string; at: number; who: string; href: string | null };
export type BuyerHeaderData = {
  now: number;
  today: string;
  viewerId: string;
  alerts: BuyerAlert[];
  tasks: Task[];
  appointments: BuyerAppt[];
};

const ms = (v: unknown) => new Date(v as string).getTime();

let apptCache: { at: number; rows: BuyerAppt[] } | null = null;

/** GHL calendar appointments over the next 45 days (and the past week), per team member; cached 5 minutes. */
async function ghlAppointments(): Promise<BuyerAppt[]> {
  if (apptCache && Date.now() - apptCache.at < 300_000) return apptCache.rows;
  const cfg = ghlConfig();
  if (!cfg) return [];
  const team = await locationUsers().catch(() => []);
  const start = Date.now() - 7 * 86_400_000;
  const end = Date.now() + 45 * 86_400_000;
  type Ev = { id: string; title?: string; startTime?: string; contactId?: string; appointmentStatus?: string; assignedUserId?: string; deleted?: boolean };
  const lists = await Promise.all(
    team.map((u) =>
      ghl<{ events?: Ev[] }>(`/calendars/events?locationId=${cfg.locationId}&userId=${u.id}&startTime=${start}&endTime=${end}`)
        .then((r) => (r.events ?? []).map((e) => ({ e, who: u.name.split(" ")[0] })))
        .catch(() => []),
    ),
  );
  const seen = new Set<string>();
  const rows: BuyerAppt[] = [];
  for (const { e, who } of lists.flat()) {
    if (seen.has(e.id) || e.deleted || e.appointmentStatus === "cancelled" || !e.startTime) continue;
    seen.add(e.id);
    rows.push({ id: e.id, title: e.title || "Appointment", at: ms(e.startTime), who, href: e.contactId ? ghlContactUrl(e.contactId) : null });
  }
  rows.sort((a, b) => a.at - b.at);
  apptCache = { at: Date.now(), rows };
  return rows;
}

/** Unread, unhandled threads from contacts on this board's pipeline, last two weeks. */
async function waiting(board: BoardKey) {
  if (!ghlConfig()) return [];
  return sql`
    SELECT b.id, COALESCE(m.name, b.name) AS name, b.last_in
    FROM hub_buyers b
    JOIN ${sql.unsafe(boardOf(board).table)} g ON b.id = 'ghl:' || g.contact_id AND g.opp IS NOT NULL
    LEFT JOIN hub_buyer_marks m ON m.buyer_id = b.id
    WHERE b.kind = 'buyer' AND b.last_in > COALESCE(m.read_at, 0) AND NOT COALESCE(m.handled, false)
      AND b.last_in > ${Date.now() - 14 * 86_400_000}
    ORDER BY b.last_in DESC LIMIT 40`;
}

/** One board's waiting threads as bell alerts; `tagged` names the board in each (the Dashboard's all-board bell). */
async function boardAlerts(key: BoardKey, tagged: boolean): Promise<BuyerAlert[]> {
  const b = boardOf(key);
  const rows = await waiting(key).catch(() => []);
  return rows.map((r) => ({
    id: `re:${tagged ? `${key}:` : ""}${r.id}:${r.last_in}`,
    name: (r.name as string) || b.Noun,
    detail: tagged ? `${b.label} · Waiting on a reply` : "Waiting on a reply",
    at: Number(r.last_in),
    href: `${b.route}?tab=inbox&c=${encodeURIComponent(r.id as string)}`,
  }));
}

/**
 * The Pipeline header's bell, tasks and calendar for one board. `null` (the Dashboard): the bell totals every
 * board's waiting threads, and tasks come from both task lists.
 */
export async function loadBuyerHeaderData(board: BoardKey | null): Promise<BuyerHeaderData> {
  const me = await requireHubAdmin();
  const scopes = board === null ? (["sellers", "buyers"] as const) : ([board === "sellers" ? "sellers" : "buyers"] as const);
  const keys = board === null ? BOARDS.map((b) => b.key) : [boardOf(board).key];
  const [tasks, alerts, appointments] = await Promise.all([
    Promise.all(scopes.map((scope) => listTasks({ scope }).catch(() => [] as Task[]))).then((l) => l.flat()),
    Promise.all(keys.map((k) => boardAlerts(k, board === null))).then((l) => l.flat().sort((a, b) => b.at - a.at)),
    ghlAppointments().catch(() => []),
  ]);
  return { ...clock(), viewerId: me.userId, alerts, tasks, appointments };
}

export async function setHeaderTaskDone(id: string, done: boolean) {
  await requireHubAdmin();
  await setStatus(id, done ? "done" : "open");
}
