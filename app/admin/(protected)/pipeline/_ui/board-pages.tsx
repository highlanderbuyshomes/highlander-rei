// The three board pages (Inbox, List, Pipeline), each its own route: /admin/<view>/<board>.
// Server-only: each page's route file checks the board and hands it here.
import { after, connection } from "next/server";
import { lineBoards } from "@/lib/hub/telnyx-activity";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { requireHubAdmin } from "@/lib/hub/auth";
import { BOARDS, boardHref, boardOf, isBoardKey, missingPipelineMessage, type BoardKey, type BoardView } from "@/lib/hub/boards";
import { clock } from "@/lib/hub/format";
import { loadInbox } from "@/lib/hub/dispo-inbox";
import { ghlConfig, ghlContactUrl, ghlOpportunitiesUrl } from "@/lib/hub/ghl";
import { ghlInboxStale, syncGhlInbox } from "@/lib/hub/ghl-inbox";
import { loadPipeline } from "@/lib/hub/ghl-pipeline";
import { buyersPipeline, loadBuyerRecords, pipelineNames, syncGhlBuyers } from "@/lib/hub/ghl-buyers";
import { BoardProvider } from "./board-context";
import { BuyersView } from "./buyers-view";
import { BuyerListView } from "./buyer-list-view";
import { PipelineView } from "./pipeline-view";
import type { GhlStatus } from "./ghl-notice";

export type BoardPageProps = { params: Promise<{ board: string }>; searchParams: Promise<{ c?: string; tab?: string; view?: string }> };

const TITLE: Record<BoardView, string> = { inbox: "Inbox", list: "List", pipeline: "Pipeline" };

export const boardMetadata =
  (view: BoardView) =>
  async ({ params }: BoardPageProps): Promise<Metadata> => {
    const { board } = await params;
    return { title: isBoardKey(board) ? `${boardOf(board).label} · ${TITLE[view]}` : TITLE[view] };
  };

const phoneKey = (v: string | null | undefined) => (v ?? "").replace(/\D/g, "").slice(-10);

/** GHL connected, and this board's pipeline found there (by name, or its Settings override). */
async function boardStatus(board: BoardKey): Promise<GhlStatus> {
  if (!ghlConfig()) return { connected: false, error: null };
  try {
    if (await buyersPipeline(board)) return { connected: true, error: null };
    return { connected: true, error: missingPipelineMessage(board, await pipelineNames()) };
  } catch (e) {
    return { connected: true, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Admin check + the board from the URL (404 when it isn't one). */
async function boardFrom(params: BoardPageProps["params"]): Promise<BoardKey> {
  await requireHubAdmin();
  await connection();
  const { board } = await params;
  if (!isBoardKey(board)) notFound();
  return board;
}

const OLD_TABS: Record<string, BoardView> = { inbox: "inbox", list: "list", directory: "list", pipeline: "pipeline" };

/**
 * Old links from when List, Pipeline and Inbox were tabs of one page (`?tab=` / `?view=`, or a bare `?c=`
 * thread) go to their own page, so bookmarks and old bell links still land.
 */
async function redirectOldTab(key: BoardKey, searchParams: BoardPageProps["searchParams"], here: BoardView) {
  const { c, tab, view } = await searchParams;
  const old = tab ?? view;
  if (!old && (!c || here === "inbox")) return;
  const to = old ? (OLD_TABS[old] ?? here) : "inbox";
  redirect(to === "inbox" ? boardHref("inbox", key, c) : boardHref(to, key));
}

/** List: every contact on the board's GHL pipeline, from the local copy. */
export async function ListPage({ params, searchParams }: BoardPageProps) {
  const key = await boardFrom(params);
  await redirectOldTab(key, searchParams, "list");
  const connected = !!ghlConfig();
  const contactBase = connected ? ghlContactUrl("") : null;
  const [{ buyers, syncedAt }, status, pipeline] = connected
    ? await Promise.all([loadBuyerRecords(key), boardStatus(key), buyersPipeline(key).catch(() => null)])
    : [{ buyers: [], syncedAt: 0 }, { connected: false, error: null }, null];
  // Stage names for the Stage column (Sellers, Buyers, Agent Outreach).
  const stages = [...(pipeline?.stages ?? [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)).map((s) => ({ id: s.id, name: s.name }));
  // Copy the pipeline's cards in every few minutes and catch up on edits made inside GHL.
  if (status.connected && !status.error) after(() => syncGhlBuyers(150, false, key).catch((e) => console.error("syncGhlBuyers", key, e)));
  return (
    <BoardProvider board={key} contactBase={contactBase}>
      <BuyerListView {...clock()} buyers={buyers} syncedAt={syncedAt} status={status} stages={stages} />
    </BoardProvider>
  );
}

/** Pipeline: the board's GHL stages as columns. */
export async function PipelinePage({ params, searchParams }: BoardPageProps) {
  const key = await boardFrom(params);
  await redirectOldTab(key, searchParams, "pipeline");
  const contactBase = ghlConfig() ? ghlContactUrl("") : null;
  const res = await loadPipeline(key);
  return (
    <BoardProvider board={key} contactBase={contactBase}>
      <PipelineView {...clock()} {...res} ghlUrl={res.connected ? ghlOpportunitiesUrl() : null} />
    </BoardProvider>
  );
}

/** Inbox: conversations with anyone on the board's pipeline; `?c=` opens a thread. */
export async function InboxPage({ params, searchParams }: BoardPageProps) {
  const key = await boardFrom(params);
  await redirectOldTab(key, searchParams, "inbox");
  const { c } = await searchParams;
  // No GHL token: the "Connect GHL in Settings" empty state without reading anything.
  if (!ghlConfig()) {
    return (
      <BoardProvider board={key} contactBase={null}>
        <BuyersView {...clock()} rows={[]} syncedAt={0} syncOk initialOpen={null} status={{ connected: false, error: null }} stages={[]} stageByPhone={{}} boxes={[]} />
      </BoardProvider>
    );
  }

  const [inbox, pipeline, records, lines] = await Promise.all([
    loadInbox(),
    loadPipeline(key),
    loadBuyerRecords(key).catch(() => ({ buyers: [] })),
    lineBoards(),
  ]);
  if (await ghlInboxStale()) after(() => syncGhlInbox());
  const stages = pipeline.pipeline?.stages ?? [];
  // Where each contact sits in GHL: keyed by GHL contact ("c:"), phone last 10 ("p:") and email ("e:").
  const stageByPhone: Record<string, string> = {};
  // Everyone with a card on the board's pipeline (any status): the inbox shows only their conversations.
  const onBoard = new Set<string>();
  for (const o of pipeline.pipeline?.opps ?? []) {
    const k = phoneKey(o.phone);
    const keys = [`c:${o.contactId}`, k && `p:${k}`, o.email && `e:${o.email.toLowerCase()}`].filter((x): x is string => !!x);
    for (const id of keys) {
      onBoard.add(id);
      if (o.status === "open") stageByPhone[id] = o.stageId;
    }
  }
  const rows = inbox.rows.filter(
    (r) =>
      // Texted or called this board's Telnyx number, card or not.
      lines[r.id.slice(4)] === key ||
      onBoard.has(`c:${r.id.slice(4)}`) ||
      (phoneKey(r.phone) && onBoard.has(`p:${phoneKey(r.phone)}`)) ||
      (r.email && onBoard.has(`e:${r.email.toLowerCase()}`)),
  );
  return (
    <BoardProvider board={key} contactBase={ghlContactUrl("")}>
      <BuyersView
        {...clock()}
        rows={rows}
        syncedAt={inbox.syncedAt}
        syncOk={inbox.syncOk}
        initialOpen={c ?? null}
        status={{ connected: pipeline.connected, error: pipeline.error }}
        ghlError={inbox.ghlError}
        stages={stages}
        stageByPhone={stageByPhone}
        boxes={records.buyers.map((d) => ({
          phone: d.phone, email: d.email, states: d.states, counties: d.counties, cities: d.cities, vip: d.vip, funding: d.funding, closeTime: d.closeTime,
          minBeds: d.minBeds, minBaths: d.minBaths, minSqft: d.minSqft, maxSqft: d.maxSqft, minYear: d.minYear,
        }))}
      />
    </BoardProvider>
  );
}

/**
 * Every board's conversations in one Inbox (what phones open): each row knows its board, so the thread's
 * tags, stage and star act on the right pipeline. Texts from people on no board show too, unlabeled.
 */
export async function AllInboxPage({ searchParams }: Pick<BoardPageProps, "searchParams">) {
  await requireHubAdmin();
  await connection();
  const { c } = await searchParams;
  if (!ghlConfig()) {
    return (
      <BoardProvider board="sellers" contactBase={null}>
        <BuyersView {...clock()} rows={[]} syncedAt={0} syncOk initialOpen={null} status={{ connected: false, error: null }} stages={[]} stageByPhone={{}} boxes={[]} rowBoard={{}} />
      </BoardProvider>
    );
  }

  const [inbox, lines, ...pipelines] = await Promise.all([loadInbox(), lineBoards(), ...BOARDS.map((b) => loadPipeline(b.key))]);
  if (await ghlInboxStale()) after(() => syncGhlInbox());
  // Contact / phone / email → board (first board wins), and open-card stages across every board.
  const boardOfKey = new Map<string, BoardKey>();
  const stageByPhone: Record<string, string> = {};
  const stagesByBoard: Partial<Record<BoardKey, NonNullable<(typeof pipelines)[number]["pipeline"]>["stages"]>> = {};
  BOARDS.forEach((b, i) => {
    const p = pipelines[i].pipeline;
    if (!p) return;
    stagesByBoard[b.key] = p.stages;
    for (const o of p.opps) {
      const k = phoneKey(o.phone);
      for (const id of [`c:${o.contactId}`, k && `p:${k}`, o.email && `e:${o.email.toLowerCase()}`]) {
        if (!id) continue;
        if (!boardOfKey.has(id)) boardOfKey.set(id, b.key);
        if (o.status === "open" && !stageByPhone[id]) stageByPhone[id] = o.stageId;
      }
    }
  });
  const rowBoard: Record<string, BoardKey> = {};
  for (const r of inbox.rows) {
    const b =
      lines[r.id.slice(4)] ??
      boardOfKey.get(`c:${r.id.slice(4)}`) ??
      (phoneKey(r.phone) ? boardOfKey.get(`p:${phoneKey(r.phone)}`) : undefined) ??
      (r.email ? boardOfKey.get(`e:${r.email.toLowerCase()}`) : undefined);
    if (b) rowBoard[r.id] = b;
  }
  const connected = pipelines.some((p) => p.connected);
  return (
    <BoardProvider board="sellers" contactBase={ghlContactUrl("")}>
      <BuyersView
        {...clock()}
        rows={inbox.rows}
        syncedAt={inbox.syncedAt}
        syncOk={inbox.syncOk}
        initialOpen={c ?? null}
        status={{ connected, error: connected ? null : (pipelines.find((p) => p.error)?.error ?? null) }}
        ghlError={inbox.ghlError}
        stages={stagesByBoard.sellers ?? []}
        stageByPhone={stageByPhone}
        boxes={[]}
        rowBoard={rowBoard}
        stagesByBoard={stagesByBoard}
      />
    </BoardProvider>
  );
}
