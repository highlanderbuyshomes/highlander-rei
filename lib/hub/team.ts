import { kvGet } from "./db";
import type { GhlUser } from "./ghl";

/** hub_kv key: GHL user ids left out of the CRM team (Assign, Dashboard reps). Unset → DEFAULT_HIDDEN applies. */
export const TEAM_HIDDEN_KEY = "crm_team_hidden";

/** Before anyone picks in Settings → Team: Eddie is no longer on the team. */
const DEFAULT_HIDDEN = /^eddie\b/i;

export function shownInTeam(u: GhlUser, hidden: string[] | null): boolean {
  return hidden ? !hidden.includes(u.id) : !DEFAULT_HIDDEN.test(u.name.trim());
}

export async function hiddenTeamIds(): Promise<string[] | null> {
  return kvGet<string[]>(TEAM_HIDDEN_KEY).catch(() => null);
}

/** The GHL users who show as the CRM team. */
export async function crmTeam(users: GhlUser[]): Promise<GhlUser[]> {
  const hidden = await hiddenTeamIds();
  return users.filter((u) => shownInTeam(u, hidden));
}
