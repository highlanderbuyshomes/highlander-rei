import { after, connection } from "next/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireHubAdmin } from "@/lib/hub/auth";
import { boardOf, isBoardKey, missingPipelineMessage, type BoardKey } from "@/lib/hub/boards";
import { clock } from "@/lib/hub/format";
import { loadInbox } from "@/lib/hub/dispo-inbox";
import { ghlConfig, ghlContactUrl, ghlOpportunitiesUrl } from "@/lib/hub/ghl";
import { ghlInboxStale, syncGhlInbox } from "@/lib/hub/ghl-inbox";
import { loadPipeline } from "@/lib/hub/ghl-pipeline";
import { buyersPipeline, loadBuyerRecords, pipelineNames, syncGhlBuyers } from "@/lib/hub/ghl-buyers";
import { BoardProvider } from "../_ui/board-context";
import { BuyersView } from "../_ui/buyers-view";
import { BuyerListView } from "../_ui/buyer-list-view";
import { PipelineView } from "../_ui/pipeline-view";
import type { GhlStatus } from "../_ui/ghl-notice";

type Props = { params: Promise<{ board: string }>; searchParams: Promise<{ c?: string; tab?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board } = await params;
  return { title: isBoardKey(board) ? `${boardOf(board).label} · Pipeline` : "Pipeline" };
}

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

/**
 * One Pipeline board (Sellers, Buyers, Agent Outreach, Investors): THC's Buyers page (List View, Pipeline,
 * Inbox) over the board's GHL pipeline. `?tab=pipeline|inbox`; no tab is List View; `?c=` opens a thread.
 */
export default async function BoardPage({ params, searchParams }: Props) {
  await requireHubAdmin();
  await connection();
  const [{ board: key }, { c, tab }] = await Promise.all([params, searchParams]);
  if (!isBoardKey(key)) notFound();
  const board = boardOf(key);
  // No GHL token: every view shows its "Connect GHL in Settings" empty state without reading anything.
  const connected = !!ghlConfig();
  const contactBase = connected ? ghlContactUrl("") : null;

  if (tab === "list" || tab === "directory" || (!tab && !c)) {
    const [{ buyers, syncedAt }, status] = connected
      ? await Promise.all([loadBuyerRecords(board.key), boardStatus(board.key)])
      : [{ buyers: [], syncedAt: 0 }, { connected: false, error: null }];
    // Copy the pipeline's cards in every few minutes and catch up on edits made inside GHL.
    if (status.connected && !status.error) after(() => syncGhlBuyers(150, false, board.key).catch((e) => console.error("syncGhlBuyers", board.key, e)));
    return (
      <BoardProvider board={board.key} contactBase={contactBase}>
        <BuyerListView {...clock()} buyers={buyers} syncedAt={syncedAt} status={status} />
      </BoardProvider>
    );
  }

  if (tab === "pipeline") {
    const res = await loadPipeline(board.key);
    return (
      <BoardProvider board={board.key} contactBase={contactBase}>
        <PipelineView {...clock()} {...res} ghlUrl={res.connected ? ghlOpportunitiesUrl() : null} />
      </BoardProvider>
    );
  }

  if (!connected) {
    return (
      <BoardProvider board={board.key} contactBase={contactBase}>
        <BuyersView {...clock()} rows={[]} syncedAt={0} syncOk initialOpen={null} status={{ connected: false, error: null }} stages={[]} stageByPhone={{}} boxes={[]} />
      </BoardProvider>
    );
  }

  const [inbox, pipeline, records] = await Promise.all([
    loadInbox(),
    loadPipeline(board.key),
    loadBuyerRecords(board.key).catch(() => ({ buyers: [] })),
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
    for (const key of keys) {
      onBoard.add(key);
      if (o.status === "open") stageByPhone[key] = o.stageId;
    }
  }
  const rows = inbox.rows.filter(
    (r) =>
      onBoard.has(`c:${r.id.slice(4)}`) ||
      (phoneKey(r.phone) && onBoard.has(`p:${phoneKey(r.phone)}`)) ||
      (r.email && onBoard.has(`e:${r.email.toLowerCase()}`)),
  );
  return (
    <BoardProvider board={board.key} contactBase={contactBase}>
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
