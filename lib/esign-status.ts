// E-Sign list filters, after the THC E-Sign page's Waiting / Signed / Cancelled tabs and "Sent within" range.
// Highlander keeps its own Agreement.status values (actions.ts AGREEMENT_STATUSES):
//   draft, sent           -> waiting   (a draft is still waiting on signatures; it just has not been emailed yet)
//   signed, completed     -> signed
//   void                  -> cancelled
// Anything else (old or unexpected rows) counts as waiting, so it never drops out of the default view.

export type ESignStatus = "waiting" | "signed" | "cancelled";
export type ESignTab = ESignStatus | "all";
export type ESignRange = "7" | "30" | "90" | "all";

const SIGNED = ["signed", "completed"];
const CANCELLED = ["void"];

export function esignStatus(a: { status: string }): ESignStatus {
  if (SIGNED.includes(a.status)) return "signed";
  if (CANCELLED.includes(a.status)) return "cancelled";
  return "waiting";
}

/** Prisma `where` on Agreement.status for a tab (consistent with esignStatus, including unknown values). */
export function esignStatusWhere(tab: ESignTab): { status?: { in: string[] } | { notIn: string[] } } {
  switch (tab) {
    case "signed":
      return { status: { in: SIGNED } };
    case "cancelled":
      return { status: { in: CANCELLED } };
    case "waiting":
      return { status: { notIn: [...SIGNED, ...CANCELLED] } };
    default:
      return {};
  }
}

export const ESIGN_TABS: ESignTab[] = ["waiting", "signed", "cancelled", "all"];
export const ESIGN_RANGES: ESignRange[] = ["7", "30", "90", "all"];

export const parseTab = (v: string | undefined): ESignTab => (ESIGN_TABS.includes(v as ESignTab) ? (v as ESignTab) : "waiting");
export const parseRange = (v: string | undefined): ESignRange => (ESIGN_RANGES.includes(v as ESignRange) ? (v as ESignRange) : "all");

const DAY = 86_400_000;

/** Earliest createdAt for a "Sent within" range, or null for any time. */
export function rangeStart(range: ESignRange, now: number): Date | null {
  return range === "all" ? null : new Date(now - Number(range) * DAY);
}
