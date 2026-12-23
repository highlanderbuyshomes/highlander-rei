// Dashboard (speed-to-lead): new, awaiting and hot leads across the four boards.
import { BOARDS } from "@/lib/hub/boards";
import { phone as fmtPhone } from "@/lib/hub/format";
import type { DashboardData } from "@/lib/hub/dashboard";
import type { DashLead } from "@/lib/hub/speed-to-lead";
import { addressOf, people } from "./people";
import { STAGES } from "./pipeline";

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;

export const GHL_USERS = [
  { id: "u-steven", name: "Steven" },
  { id: "u-jordan", name: "Jordan Reyes" },
  { id: "u-casey", name: "Casey Lin" },
];

export function dashboard(now: number): DashboardData {
  const leads: DashLead[] = BOARDS.flatMap((b, bi) =>
    people(b.key, 8).map((p, i): DashLead => {
      const created = now - (i * 7 + bi * 3 + 1) * HOUR - i * 13 * MIN;
      const touched = i % 3 !== 0;
      const replied = i % 4 === 1;
      return {
        id: `opp-${p.id}`,
        contactId: `ghl-${p.id}`,
        board: b.key,
        name: p.name,
        sub: b.key === "sellers" ? addressOf(p) : fmtPhone(p.phone),
        stage: STAGES[b.key][i % 3].name,
        firstStage: i % 3 === 0,
        open: i !== 7,
        source: p.source,
        reps: i % 6 === 5 ? [] : [GHL_USERS[i % GHL_USERS.length].id],
        hot: i % 5 === 2,
        createdAt: i === 6 ? now - 9 * DAY : created,
        lastIn: replied ? { at: created + 2 * HOUR, kind: "text" } : null,
        lastOut: touched ? { at: created + (i + 1) * 4 * MIN, kind: i % 2 ? "call" : "text" } : null,
        firstOut: touched ? created + (i + 1) * 4 * MIN : null,
        touches: touched ? { call: i % 3, text: 1 + (i % 2) } : i % 2 ? null : { call: 0, text: 0 },
      };
    }),
  );
  return { connected: true, errors: [], leads, users: GHL_USERS, dismissed: {} };
}
