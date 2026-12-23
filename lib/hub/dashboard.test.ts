import { beforeEach, expect, test, vi } from "vitest";
import type { Opp, PipelineResult } from "./ghl-pipeline";
import type { BoardKey } from "./boards";

let connected = false;
vi.mock("./ghl", () => ({
  ghlConfig: () => (connected ? { token: "t", locationId: "l" } : null),
  locationUsers: async () => [{ id: "u1", name: "Steven Culebro" }],
}));
const pipelines: Partial<Record<BoardKey, PipelineResult>> = {};
const loadPipeline = vi.fn(async (k: BoardKey) => pipelines[k] ?? { pipeline: null, error: `Pipeline not found in GHL: ${k}`, connected: true });
vi.mock("./ghl-pipeline", () => ({
  loadPipeline: (k: BoardKey) => loadPipeline(k),
  conversations: async () => [{ contactId: "c2", lastMessageDirection: "inbound", lastMessageDate: 9_000, lastMessageType: "TYPE_CALL" }],
}));
vi.mock("./ghl-inbox", () => ({ ACTIVITY_KEY: "ghl_activity" }));
const kv: Record<string, unknown> = {};
vi.mock("./db", () => ({
  kvGet: async (k: string) => kv[k] ?? null,
  sql: Object.assign(async () => [], { unsafe: (s: string) => s }),
}));

const { dashboardData } = await import("./dashboard");

const NOW = 100 * 86_400_000;
const opp = (o: Partial<Opp>): Opp =>
  ({ id: "o", name: "", stageId: "a", status: "open", contactId: "c", contactName: "Pat", assignedTo: null, phone: null, tags: [], source: null, createdAt: NOW - 1000, lastOut: null, ...o }) as Opp;

beforeEach(() => {
  connected = false;
  loadPipeline.mockClear();
  for (const k of Object.keys(pipelines)) delete pipelines[k as BoardKey];
  for (const k of Object.keys(kv)) delete kv[k];
});

test("no GHL: empty, nothing read", async () => {
  expect(await dashboardData(NOW)).toEqual({ connected: false, errors: [], leads: [], users: [], dismissed: {} });
  expect(loadPipeline).not.toHaveBeenCalled();
});

test("GHL: rows from cards + stored activity + conversation list; missing pipelines reported; old idle cards dropped", async () => {
  connected = true;
  kv.ghl_activity = { c1: { calls: 2, texts: 3, firstOut: NOW - 900, lastOut: { at: NOW - 500, kind: "call" }, lastIn: null, firstIn: null } };
  kv.dashboard_dismissed = { c1: new Date(NOW).toISOString(), bad: "nope" };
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
      opps: [
        opp({ id: "o1", contactId: "c1", tags: ["HOT"], assignedTo: "u1", phone: "6025551234" }),
        opp({ id: "o2", contactId: "c2", stageId: "b", createdAt: 1, lastOut: 5_000 }),
        opp({ id: "o3", contactId: "c3", createdAt: 1, status: "lost" }),
      ],
    },
  };
  const d = await dashboardData(NOW);
  expect(d.connected).toBe(true);
  expect(d.users).toEqual([{ id: "u1", name: "Steven Culebro" }]);
  expect(d.dismissed).toEqual({ c1: NOW });
  expect(d.errors.map((e) => e.key)).toEqual(["buyers", "agents", "investors"]);
  expect(d.leads.map((l) => l.id)).toEqual(["o1", "o2"]);
  const [a, b] = d.leads;
  expect(a).toMatchObject({ board: "sellers", stage: "New Lead", firstStage: true, hot: true, reps: ["u1"], sub: "(602) 555-1234", touches: { call: 2, text: 3 }, lastOut: { at: NOW - 500, kind: "call" }, firstOut: NOW - 900 });
  // No stored activity: the conversation list says they called last, after our last outbound.
  expect(b).toMatchObject({ stage: "Offer Sent", firstStage: false, touches: null, lastIn: { at: 9_000, kind: "call" }, lastOut: { at: 5_000, kind: "text" } });
});
