/**
 * The admin's GHL pipeline boards (copied from the THC admin's src/lib/boards.ts, widened to four).
 * Sellers, Buyers, Agent Outreach and Investors share every view (List View, Pipeline, Inbox); this says
 * which GHL pipeline and which local copy each one reads.
 * A plain module (no "server-only", no "use client"): server code and client views both import it.
 */

export type BoardKey = "sellers" | "buyers" | "agents" | "investors";

export type Board = {
  key: BoardKey;
  /** Subtab title. */
  label: string;
  /** Default GHL pipeline name; kv `board_pipelines` can override it per board (see pipelineName). */
  ghlPipeline: string;
  /** Buyer-only extras (deal blasts, buyer dialer, sign-ups, buyer logins): Buyers only. */
  buyerExtras: boolean;
  /** One person on the board, for copy ("Add buyer", "agent"). */
  noun: string;
  /** "Buyer" / "Agent", for headings and buttons. */
  Noun: string;
  nounPlural: string;
  /** Local copy of the board's cards + contacts (prisma/schema.prisma). */
  table: "hub_ghl_sellers" | "hub_ghl_buyers" | "hub_ghl_agents" | "hub_ghl_investors";
  /** kv key: when the board's full card list was last copied in. */
  syncKey: string;
};

const board = (key: BoardKey, label: string, ghlPipeline: string, noun: string, table: Board["table"]): Board => ({
  key,
  label,
  ghlPipeline,
  buyerExtras: key === "buyers",
  noun,
  Noun: noun[0].toUpperCase() + noun.slice(1),
  nounPlural: `${noun}s`,
  table,
  syncKey: `${table}_opps_at`,
});

/**
 * The three board pages, each its own admin page (and rail item): Inbox, List, Pipeline. Every board
 * (Sellers, Buyers, …) shows on each one: /admin/<view>/<board>.
 */
export type BoardView = "inbox" | "list" | "pipeline";
export const BOARD_VIEWS: BoardView[] = ["inbox", "list", "pipeline"];
export const isBoardView = (v: unknown): v is BoardView => BOARD_VIEWS.includes(v as BoardView);

/** A board's page for one view; `c` opens that thread (Inbox). */
export const boardHref = (view: BoardView, key: BoardKey, c?: string | null) =>
  `/admin/${view}/${key}${c ? `?c=${encodeURIComponent(c)}` : ""}`;

/** In picker order. */
export const BOARDS: Board[] = [
  board("sellers", "Sellers", "Sellers", "seller", "hub_ghl_sellers"),
  board("buyers", "Buyers", "Buyers", "buyer", "hub_ghl_buyers"),
  board("agents", "Agent Outreach", "Agent Outreach", "agent", "hub_ghl_agents"),
  board("investors", "Investors", "Investors", "investor", "hub_ghl_investors"),
];

export const isBoardKey = (k: unknown): k is BoardKey => BOARDS.some((b) => b.key === k);

/** Anything unknown is Buyers. */
export const boardOf = (key: BoardKey | string | undefined | null): Board => BOARDS.find((b) => b.key === key) ?? BOARDS[1];

/** kv `board_pipelines`: GHL pipeline names that replace the defaults, e.g. { "sellers": "Acquisitions" }. */
export type PipelineNames = Partial<Record<BoardKey, string>>;

/** The GHL pipeline name a board reads: the kv override when set, else the default. */
export const pipelineName = (key: BoardKey, names?: PipelineNames | null) => names?.[key]?.trim() || boardOf(key).ghlPipeline;

const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

/** The board's pipeline among the location's pipelines: same name (any case), else one whose name contains it; null when none. */
export function pickPipeline<P extends { name: string }>(pipelines: P[], key: BoardKey = "buyers", names?: PipelineNames | null): P | null {
  const want = norm(pipelineName(key, names));
  return pipelines.find((p) => norm(p.name) === want) ?? pipelines.find((p) => norm(p.name).includes(want)) ?? null;
}

/** What to show when a board's pipeline is missing in GHL. */
export const missingPipelineMessage = (key: BoardKey = "buyers", names?: PipelineNames | null) => `Pipeline not found in GHL: ${pipelineName(key, names)}`;
