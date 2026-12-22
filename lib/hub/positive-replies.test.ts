import { beforeEach, expect, test, vi } from "vitest";

// A fake `sql`: answers with the rows of whichever board table the query names (via sql.unsafe).
const rowsByTable: Record<string, Record<string, unknown>[]> = {};
const asked: string[] = [];
vi.mock("./db", () => {
  const sql = (strings: TemplateStringsArray, ...values: unknown[]) => {
    const table = values.find((v): v is { table: string } => typeof v === "object" && v !== null && "table" in v)?.table ?? "";
    asked.push(table);
    return Promise.resolve(rowsByTable[table] ?? []);
  };
  sql.unsafe = (table: string) => ({ table });
  return { sql };
});
let connected = true;
vi.mock("./ghl", () => ({ ghlConfig: () => (connected ? { token: "t", locationId: "l" } : null) }));

const { positiveReplies } = await import("./positive-replies");

const now = Date.now();
const row = (id: string, body: string, minutesAgo: number, label: string | null = null) => ({ id, name: `Name ${id}`, label, body, at: now - minutesAgo * 60_000 });

beforeEach(() => {
  connected = true;
  asked.length = 0;
  for (const k of Object.keys(rowsByTable)) delete rowsByTable[k];
  rowsByTable.hub_ghl_sellers = [row("ghl:s1", "Yes, interested! Call me", 5), row("ghl:s2", "Not interested, stop", 10)];
  rowsByTable.hub_ghl_buyers = [row("ghl:b1", "Yes please send it", 1)];
});

test("one board: only that board's rows, each tagged with the board", async () => {
  const out = await positiveReplies("sellers");
  expect(out.map((r) => [r.id, r.board])).toEqual([["ghl:s1", "sellers"]]);
  expect(asked).toEqual(["hub_ghl_sellers"]);
});

test("no board: every board, newest first, each tagged with its board", async () => {
  const out = await positiveReplies();
  expect(out.map((r) => [r.id, r.board])).toEqual([
    ["ghl:b1", "buyers"],
    ["ghl:s1", "sellers"],
  ]);
  expect(asked.sort()).toEqual(["hub_ghl_agents", "hub_ghl_buyers", "hub_ghl_investors", "hub_ghl_sellers"]);
});

test("a label set in the inbox wins over the auto read", async () => {
  rowsByTable.hub_ghl_sellers = [row("ghl:s3", "ok", 3, "positive"), row("ghl:s4", "Yes, interested!", 4, "negative")];
  expect((await positiveReplies("sellers")).map((r) => r.id)).toEqual(["ghl:s3"]);
});

test("limit caps the list", async () => {
  rowsByTable.hub_ghl_sellers = [row("ghl:a", "Yes interested", 1), row("ghl:b", "Yes interested", 2), row("ghl:c", "Yes interested", 3)];
  expect((await positiveReplies("sellers", 2)).map((r) => r.id)).toEqual(["ghl:a", "ghl:b"]);
});

test("GHL not configured: nothing, and no query", async () => {
  connected = false;
  expect(await positiveReplies("sellers")).toEqual([]);
  expect(await positiveReplies()).toEqual([]);
  expect(asked).toEqual([]);
});
