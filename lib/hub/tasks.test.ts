import { beforeEach, expect, test, vi } from "vitest";

type Call = { text: string; values: unknown[] };
const calls: Call[] = [];
let rows: Record<string, unknown>[] = [];
vi.mock("./db", () => ({
  ensureSchema: async () => {},
  sql: (strings: TemplateStringsArray, ...values: unknown[]) => {
    calls.push({ text: strings.join("?"), values });
    return Promise.resolve(rows);
  },
}));

const { addTask, listTasks, setStatus } = await import("./tasks");

beforeEach(() => {
  calls.length = 0;
  rows = [];
});

const base = { title: "Call seller", notes: "", assigneeIds: ["u1", "u2"], createdById: "u1", due: "2026-12-24", priority: "high" as const, leadId: null, leadName: "Sam", leadAddress: null };

test("create: a fresh uuid id, first assignee, board scope", async () => {
  const id = await addTask(base, "agents");
  expect(id).toMatch(/^[0-9a-f-]{36}$/);
  const [c] = calls;
  expect(c.text).toContain("INSERT INTO hub_tasks");
  expect(c.values[0]).toBe(id);
  expect(c.values[3]).toBe("u1");
  expect(c.values[4]).toEqual(["u1", "u2"]);
  expect(c.values.at(-1)).toBe("agents");
});

test("complete: stamps completed_at; reopen clears it", async () => {
  await setStatus("t1", "done");
  await setStatus("t1", "open");
  expect(calls[0].values[0]).toBe("done");
  expect(typeof calls[0].values[1]).toBe("string");
  expect(calls[1].values[1]).toBeNull();
});

test("list: ordered by due then creation, mapped, scope all or one board", async () => {
  rows = [{ id: "a", title: "T", notes: "", assignee_id: "u1", assignee_ids: [], created_by_id: "u1", due: "2026-12-24", priority: "normal", lead_id: null, lead_name: null, lead_address: null, status: "open", scope: "buyers", created_at: "2026-12-20T00:00:00Z", completed_at: null }];
  const all = await listTasks({ scope: "all", doneDays: null });
  expect(calls[0].text).toContain("ORDER BY due, created_at");
  expect(calls[0].values[0]).toBe(true);
  expect(all[0].assigneeIds).toEqual(["u1"]);
  await listTasks({ scope: "investors" });
  expect(calls[1].values[0]).toBe(false);
  expect(calls[1].values[1]).toBe("investors");
});
