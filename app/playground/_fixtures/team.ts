// Tasks, team members and revenue deals.
import type { Task } from "@/lib/hub/tasks";
import type { AppUser } from "@/lib/hub/users";
import type { RevenueDeal } from "@/lib/hub/revenue-totals";
import { addressOf, people } from "./people";

const DAY = 24 * 3600_000;

export const TEAM: AppUser[] = [
  { id: "user-steven", email: "steven@example.com", name: "Steven", first: "Steven", role: "admin" },
  { id: "user-jordan", email: "jordan.reyes@example.com", name: "Jordan Reyes", first: "Jordan", role: "admin" },
  { id: "user-casey", email: "casey.lin@example.com", name: "Casey Lin", first: "Casey", role: "caller" },
];

/** YYYY-MM-DD, `days` from `today`. */
const shift = (today: string, days: number) => new Date(Date.parse(`${today}T12:00:00Z`) + days * DAY).toISOString().slice(0, 10);

const TITLES = [
  "Call back about roof inspection", "Send cash offer", "Walkthrough with contractor", "Follow up on signed PSA",
  "Text buyer list the Glendale deal", "Get title commitment", "Order comps for Mesa duplex", "Confirm EMD received",
  "Check in after voicemail", "Send JV packet", "Schedule photos", "Ask agent for price drop",
];

export function tasks(now: number, today: string): Task[] {
  const scopes = ["sellers", "buyers", "agents", "investors"] as const;
  return TITLES.map((title, i) => {
    const scope = scopes[i % 4];
    const p = people(scope, 12)[i];
    const assignees = i % 4 === 3 ? [TEAM[0].id, TEAM[1].id] : [TEAM[i % 3].id];
    const done = i >= 10;
    return {
      id: `task-${i + 1}`,
      title,
      notes: i % 3 === 0 ? "Seller prefers texts after 5pm." : "",
      assigneeId: assignees[0],
      assigneeIds: assignees,
      createdById: TEAM[0].id,
      due: shift(today, [-2, 0, 0, 1, 3, 7, -1, 2, 0, 5, -3, -6][i]),
      priority: i % 3 === 1 ? "high" : "normal",
      leadId: `ghl-${p.id}`,
      leadName: p.name,
      leadAddress: scope === "sellers" ? addressOf(p) : null,
      status: done ? "done" : "open",
      scope,
      createdAt: now - (i + 3) * DAY,
      completedAt: done ? now - (i - 9) * DAY : null,
    };
  });
}

export function revenue(today: string): RevenueDeal[] {
  const year = Number(today.slice(0, 4));
  const rows: [number, number, number, string, number, string][] = [
    [year, 0, 18, "4512 N 32nd St, Phoenix, AZ 85018", 18500, "Assignment fee"],
    [year, 1, 7, "1847 E Baseline Rd, Mesa, AZ 85204", 24000, "Double close"],
    [year, 2, 22, "9921 W Bell Rd, Peoria, AZ 85382", 12750, "Assignment fee"],
    [year, 4, 3, "301 S Gilbert Rd, Gilbert, AZ 85296", 31000, "Flip profit"],
    [year, 5, 28, "7720 E Camelback Rd, Scottsdale, AZ 85251", 42500, "Flip profit"],
    [year, 7, 11, "2214 W Indian School Rd, Phoenix, AZ 85015", 9800, "Assignment fee"],
    [year, 8, 30, "615 E University Dr, Tempe, AZ 85281", 16200, "Novation"],
    [year, 10, 9, "1290 S Alma School Rd, Chandler, AZ 85286", 21000, "Assignment fee"],
    [year, 11, 2, "4040 E Speedway Blvd, Tucson, AZ 85712", 14300, "Assignment fee"],
    [year - 1, 9, 15, "8805 W Thunderbird Rd, Peoria, AZ 85381", 19900, "Assignment fee"],
    [year - 1, 11, 20, "1502 N 7th Ave, Phoenix, AZ 85007", 27500, "Double close"],
  ];
  return rows
    .map(([y, m, d, address, amount, note], i) => ({ id: `deal-${i + 1}`, date: `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`, address, amount, note }))
    .filter((r) => r.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date));
}
