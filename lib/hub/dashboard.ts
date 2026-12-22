// The Dashboard's data: THC's Control Center (src/app/admin/page.tsx) rebuilt on GHL. THC's REsimpli seller
// KPIs and queues are not ported; each Pipeline board (Sellers, Buyers, Agent Outreach, Investors) gets its
// stage counts, threads waiting on a reply, and positive replies.
import { ghlConfig } from "./ghl";
import { loadPipeline } from "./ghl-pipeline";
import { positiveReplies, type PositiveReply } from "./positive-replies";
import { BOARDS, type BoardKey } from "./boards";

export type DashboardBoard = {
  key: BoardKey;
  /** Open cards per stage, in the pipeline's stage order. */
  stages: { name: string; count: number }[];
  /** Open cards whose contact's latest message (text, email or call) wants an answer. */
  unanswered: number;
  /** Unread threads whose latest text reads positive, newest first. */
  positive: PositiveReply[];
  /** Why the board couldn't load (pipeline not found by name, GHL error); null when it did. */
  error: string | null;
};
export type DashboardData = { connected: boolean; boards: DashboardBoard[] };

const empty = (key: BoardKey, error: string | null = null): DashboardBoard => ({ key, stages: [], unanswered: 0, positive: [], error });

/** Every board's monitor row. No GHL token: four empty boards and no GHL or database reads. */
export async function dashboardData(): Promise<DashboardData> {
  if (!ghlConfig()) return { connected: false, boards: BOARDS.map((b) => empty(b.key)) };
  const boards = await Promise.all(
    BOARDS.map(async ({ key }): Promise<DashboardBoard> => {
      const [res, positive] = await Promise.all([
        loadPipeline(key),
        positiveReplies(key, 8).catch((e) => (console.error("positiveReplies", key, e), [] as PositiveReply[])),
      ]);
      if (!res.pipeline) return empty(key, res.error);
      const open = res.pipeline.opps.filter((o) => o.status === "open");
      const count = new Map<string, number>();
      for (const o of open) count.set(o.stageId, (count.get(o.stageId) ?? 0) + 1);
      return {
        key,
        stages: res.pipeline.stages.map((s) => ({ name: s.name, count: count.get(s.id) ?? 0 })),
        unanswered: open.filter((o) => o.needsReply).length,
        positive,
        error: null,
      };
    }),
  );
  return { connected: true, boards };
}
