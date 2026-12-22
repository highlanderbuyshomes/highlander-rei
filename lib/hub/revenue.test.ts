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

const { totals, addDeal, updateDeal, deleteDeal, parseDealInput } = await import("./revenue");

beforeEach(() => {
  calls.length = 0;
  rows = [];
});

const d = (date: string, amount: number) => ({ id: date + amount, date, address: "", amount, note: "" });

test("totals: Mar 31 is March and Q1; Dec 31 is its year", () => {
  const deals = [d("2026-03-31", 100)];
  expect(totals(deals, "month")).toEqual([{ key: "2026-03", label: "March 2026", total: 100, count: 1 }]);
  expect(totals(deals, "quarter")[0]).toMatchObject({ key: "2026-Q1", total: 100 });
  expect(totals([d("2026-12-31", 5)], "year")).toEqual([{ key: "2026", label: "2026", total: 5, count: 1 }]);
});

test("totals: sums per period, newest first; empty is []", () => {
  const deals = [d("2026-01-05", 10), d("2026-01-20", 15.5), d("2025-12-31", 7), d("2026-04-01", 3)];
  expect(totals(deals, "month").map((r) => [r.key, r.total, r.count])).toEqual([["2026-04", 3, 1], ["2026-01", 25.5, 2], ["2025-12", 7, 1]]);
  expect(totals(deals, "quarter").map((r) => r.key)).toEqual(["2026-Q2", "2026-Q1", "2025-Q4"]);
  expect(totals([], "year")).toEqual([]);
});

test("parseDealInput validates date, amount and trims text", () => {
  expect(parseDealInput({ date: "2026-03-31", address: " 1 Main ", amount: "1250.50", note: " ok " })).toEqual({ date: "2026-03-31", address: "1 Main", amount: 1250.5, note: "ok" });
  expect(parseDealInput({ date: "2026-02-30", address: "", amount: "1", note: "" })).toBeNull();
  expect(parseDealInput({ date: "03/31/2026", address: "", amount: "1", note: "" })).toBeNull();
  expect(parseDealInput({ date: "2026-03-31", address: "", amount: "-5", note: "" })).toBeNull();
  expect(parseDealInput({ date: "2026-03-31", address: "", amount: "1.234", note: "" })).toBeNull();
  expect(parseDealInput({ date: "2026-03-31", address: "", amount: "abc", note: "" })).toBeNull();
  expect(parseDealInput({ date: "2026-03-31", address: "", amount: "", note: "" })).toBeNull();
  expect(parseDealInput({ date: "2026-03-31", address: "", amount: "0", note: "" })?.amount).toBe(0);
  expect(parseDealInput({ date: "2026-03-31", address: "", amount: "1,2,3", note: "" })).toBeNull();
  expect(parseDealInput({ date: "2026-03-31", address: "", amount: "1,234.50", note: "" })?.amount).toBe(1234.5);
  expect(parseDealInput({ date: "2026-03-31", address: "", amount: "$12,000", note: "" })?.amount).toBe(12000);
  expect(parseDealInput({ date: "2026-03-31", address: "", amount: "$1,234,567.89", note: "" })?.amount).toBe(1234567.89);
});

test("add passes a uuid; update/delete refuse a non-uuid id", async () => {
  const input = { date: "2026-03-31", address: "a", amount: 1, note: "" };
  const id = await addDeal(input);
  expect(id).toMatch(/^[0-9a-f-]{36}$/);
  expect(calls[0].text).toContain("INSERT INTO hub_revenue_deals");
  expect(calls[0].values[0]).toBe(id);
  await expect(updateDeal("x'; drop", input)).rejects.toThrow();
  await expect(deleteDeal("nope")).rejects.toThrow();
  expect(calls).toHaveLength(1);
  await deleteDeal(id);
  expect(calls[1].text).toContain("DELETE FROM hub_revenue_deals");
});
