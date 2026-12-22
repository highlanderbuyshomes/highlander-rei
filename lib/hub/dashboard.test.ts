import { beforeEach, expect, test, vi } from "vitest";
import type { PipelineResult } from "./ghl-pipeline";
import type { BoardKey } from "./boards";

let connected = false;
vi.mock("./ghl", () => ({ ghlConfig: () => (connected ? { token: "t", locationId: "l" } : null) }));
const pipelines: Partial<Record<BoardKey, PipelineResult>> = {};
const loadPipeline = vi.fn(async (k: BoardKey) => pipelines[k] ?? { pipeline: null, error: `Pipeline not found in GHL: ${k}`, connected: true });
vi.mock("./ghl-pipeline", () => ({ loadPipeline: (k: BoardKey) => loadPipeline(k) }));
const positiveReplies = vi.fn(async (k: BoardKey) => (k === "sellers" ? [{ id: "ghl:s1", name: "Sam", text: "Yes", at: 1, board: k }] : []));
vi.mock("./positive-replies", () => ({ positiveReplies: (k: BoardKey) => positiveReplies(k) }));

const { dashboardData } = await import("./dashboard");

const opp = (stageId: string, status: string, needsReply = false) => ({ stageId, status, needsReply }) as never;

beforeEach(() => {
  connected = false;
  loadPipeline.mockClear();
  positiveReplies.mockClear();
  for (const k of Object.keys(pipelines)) delete pipelines[k as BoardKey];
});

test("no GHL: four boards with empty arrays and zeros, nothing read", async () => {
  expect(await dashboardData()).toEqual({
    connected: false,
    boards: (["sellers", "buyers", "agents", "investors"] as const).map((key) => ({ key, stages: [], unanswered: 0, positive: [], error: null })),
  });
  expect(loadPipeline).not.toHaveBeenCalled();
  expect(positiveReplies).not.toHaveBeenCalled();
});

test("GHL: open cards counted per stage, waiting ones as unanswered; a missing pipeline keeps its message", async () => {
  connected = true;
  pipelines.sellers = {
    connected: true,
    error: null,
    pipeline: {
      id: "p",
      name: "Sellers",
      cities: [],
      stages: [
        { id: "a", name: "New Lead" },
        { id: "b", name: "Offer Sent" },
      ],
      opps: [opp("a", "open", true), opp("a", "open"), opp("b", "won", true), opp("b", "open", true)],
    },
  };
  const { connected: c, boards } = await dashboardData();
  expect(c).toBe(true);
  expect(boards[0]).toEqual({
    key: "sellers",
    stages: [
      { name: "New Lead", count: 2 },
      { name: "Offer Sent", count: 1 },
    ],
    unanswered: 2,
    positive: [{ id: "ghl:s1", name: "Sam", text: "Yes", at: 1, board: "sellers" }],
    error: null,
  });
  expect(boards[2]).toEqual({ key: "agents", stages: [], unanswered: 0, positive: [], error: "Pipeline not found in GHL: agents" });
});
