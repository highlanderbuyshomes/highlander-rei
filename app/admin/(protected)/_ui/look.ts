// The admin's one look: buttons, segmented controls, chips, inputs, cards, stat tiles, pills and table
// headers. Every admin page draws with these so Pipeline, Tasks, E-Sign, Settings and the rest match.
// Plain class strings (no hooks), so server and client components both use them.

/** Main action on a screen (one per screen). */
export const btnPrimary =
  "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-navy px-3.5 text-sm font-medium text-white transition-colors hover:bg-navy-deep disabled:cursor-default disabled:opacity-50";
/** Every other button. */
export const btnSecondary =
  "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-white px-3.5 text-sm font-medium text-ink transition-colors hover:bg-canvas disabled:cursor-default disabled:opacity-50";
/** Delete / remove: red text, no fill. */
export const btnDanger =
  "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-default disabled:opacity-50";
/** Square icon button (header tools, close buttons). */
export const iconBtn =
  "relative grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-canvas hover:text-ink disabled:opacity-50";

/** Segmented control (List / Pipeline / Inbox, Month / Quarter / Year …). */
export const seg = "inline-flex h-9 shrink-0 items-center gap-0.5 rounded-lg bg-ink/[0.05] p-0.5";
export const segItem = (on: boolean) =>
  `inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors ${
    on ? "bg-white text-ink shadow-[0_1px_2px_rgba(17,17,16,0.1)]" : "text-muted hover:text-ink"
  }`;

/** Filter chip (board, assignee, sentiment …). */
export const chip = (on: boolean) =>
  `inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-sm transition-colors ${
    on ? "border-navy/30 bg-navy/[0.06] font-medium text-navy" : "border-line bg-white text-ink/75 hover:bg-canvas hover:text-ink"
  }`;

/** Text input / select / textarea (add `h-auto py-2` for a textarea). */
export const field =
  "h-9 w-full min-w-0 rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none transition placeholder:text-muted focus:border-navy/40 focus:ring-2 focus:ring-navy/15";
export const fieldLabel = "mb-1 block text-xs font-medium text-muted";

/** White content card. */
export const card = "rounded-xl border border-line bg-white shadow-[0_1px_2px_rgba(17,17,16,0.04)]";
export const cardTitle = "text-sm font-semibold text-ink";
/** Card header row: title left, actions right. */
export const cardHead = "flex items-center justify-between gap-3 border-b border-line px-4 py-3";

/** Stat tile label and number. */
export const statLabel = "text-xs text-muted";
export const statValue = "mt-1 text-2xl font-semibold tabular-nums text-ink";

/** Tiny table column header. */
export const th = "text-[11px] font-medium uppercase tracking-wide text-muted";

/** Avatar initials: soft navy. */
export const avatar = "grid h-8 w-8 shrink-0 place-items-center rounded-full bg-navy/10 text-[11px] font-semibold text-navy";

export type Tone = "green" | "amber" | "red" | "gray" | "navy";
const TONES: Record<Tone, string> = {
  green: "bg-emerald-500/10 text-emerald-700",
  amber: "bg-amber-500/10 text-amber-700",
  red: "bg-red-500/10 text-red-700",
  gray: "bg-ink/[0.06] text-ink/70",
  navy: "bg-navy/10 text-navy",
};
/** Small status pill. */
export const pill = (tone: Tone) => `inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]}`;

/** Page body: wide pages, and forms/settings (left-aligned). */
export const pageWide = "mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8";
export const pageNarrow = "w-full max-w-3xl px-4 py-6 sm:px-6 lg:px-8";

/** Sub-tab under the header (Pipeline boards, E-Sign sections, Marketing, Settings). */
export const subTab = (on: boolean) =>
  `-mb-px shrink-0 whitespace-nowrap border-b-2 py-3 text-sm font-medium transition-colors ${
    on ? "border-navy text-ink" : "border-transparent text-muted hover:text-ink"
  }`;
export const subTabRow = "flex shrink-0 gap-6 overflow-x-auto border-b border-line bg-white px-4 [scrollbar-width:none] sm:px-6 lg:px-8";

/** Modal / drawer panel. */
export const modal = "overflow-hidden rounded-xl border border-line bg-white text-ink shadow-[0_24px_60px_-16px_rgba(17,17,16,0.3)]";
export const modalHead = "flex items-center justify-between gap-3 border-b border-line px-5 py-3.5";
export const modalFoot = "flex items-center justify-end gap-2 border-t border-line px-5 py-3";

/** Green "saved" / red "error" banner. */
export const okBox = "rounded-lg border border-emerald-600/20 bg-emerald-500/[0.07] px-4 py-3 text-sm text-emerald-800";
export const errBox = "rounded-lg border border-red-600/20 bg-red-500/[0.06] px-4 py-3 text-sm text-red-700";
