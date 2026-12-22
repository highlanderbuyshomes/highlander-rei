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

const { parseSignup, saveSignup } = await import("./signups");

beforeEach(() => {
  calls.length = 0;
  rows = [];
});

test("parse: needs an email or a phone", () => {
  expect(parseSignup({ name: "Sam" })).toEqual({ ok: false, error: expect.stringMatching(/email or phone/i) });
  expect(parseSignup({ name: "Sam", email: "", phone: "  " }).ok).toBe(false);
});

test("parse: trims, lowercases the email, keeps phone digits, caps the name", () => {
  const r = parseSignup({ name: `  ${"x".repeat(200)} `, email: "  Sam@Example.COM ", phone: "(602) 555-0100", source: " fb " });
  expect(r).toEqual({ ok: true, value: { name: "x".repeat(120), email: "sam@example.com", phone: "6025550100", source: "fb" } });
});

test("parse: rejects a bad email or a phone outside 10-15 digits", () => {
  expect(parseSignup({ email: "not-an-email" }).ok).toBe(false);
  expect(parseSignup({ email: `${"a".repeat(250)}@x.co` }).ok).toBe(false);
  expect(parseSignup({ phone: "555-0100" }).ok).toBe(false);
  expect(parseSignup({ phone: "1".repeat(16) }).ok).toBe(false);
  expect(parseSignup({ phone: "+1 602 555 0100" }).ok).toBe(true);
});

test("parse: non-string fields are ignored, not crashed on", () => {
  expect(parseSignup({ name: 5, email: ["a@b.co"], phone: "6025550100" })).toEqual({ ok: true, value: { name: "", email: null, phone: "6025550100", source: "" } });
  expect(parseSignup(null).ok).toBe(false);
});

test("save: a fresh uuid, and a repeat email updates the existing row", async () => {
  rows = [{ id: "existing" }];
  const id = await saveSignup({ name: "Sam", email: "sam@example.com", phone: null, source: "" });
  expect(id).toBe("existing");
  const [c] = calls;
  expect(c.text).toContain("INSERT INTO hub_signups");
  expect(c.text).toMatch(/ON CONFLICT \(email\) DO UPDATE/);
  expect(c.values[0]).toMatch(/^[0-9a-f-]{36}$/);
  expect(c.values[2]).toBe("sam@example.com");
});
