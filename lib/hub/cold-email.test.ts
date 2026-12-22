import { afterEach, expect, test, vi } from "vitest";

const calls: { text: string; values: unknown[] }[] = [];
let boardRows: Record<string, unknown>[] = [];
vi.mock("./db", () => ({
  ensureSchema: async () => {},
  sql: Object.assign(
    (strings: TemplateStringsArray, ...values: unknown[]) => {
      const text = strings.join("?");
      calls.push({ text, values });
      return Promise.resolve(text.startsWith("SELECT") ? boardRows : []);
    },
    { unsafe: (s: string) => s },
  ),
}));

const { sendColdEmail, personalize } = await import("./cold-email");

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  calls.length = 0;
});

test("no GHL: every recipient failed with 'GHL not connected', nothing sent or recorded", async () => {
  vi.stubEnv("GHL_API_TOKEN", "");
  vi.stubEnv("GHL_LOCATION_ID", "");
  const fetchSpy = vi.fn();
  vi.stubGlobal("fetch", fetchSpy);
  const r = await sendColdEmail({ board: "sellers", contactIds: ["c1", "c2"], subject: "Hi", body: "Hello {first_name}" });
  expect(r).toEqual({ sent: 0, failed: [{ id: "c1", error: "GHL not connected" }, { id: "c2", error: "GHL not connected" }] });
  expect(fetchSpy).not.toHaveBeenCalled();
  expect(calls).toEqual([]);
});

test("personalize: {first_name} filled, falls back to 'there'; body escaped to HTML", () => {
  expect(personalize("Hi {first_name},", "Sam")).toBe("Hi Sam,");
  expect(personalize("Hi {first_name},", "")).toBe("Hi there,");
});

test("connected (fetch mocked): personalizes, skips no-email and off-board contacts, logs every attempt", async () => {
  vi.stubEnv("GHL_API_TOKEN", "test-token");
  vi.stubEnv("GHL_LOCATION_ID", "test-loc");
  boardRows = [
    { contact_id: "c1", opp: { contactName: "Sam Lee", email: null }, contact: { firstName: "Sam", email: "sam@example.com" } },
    { contact_id: "c2", opp: { contactName: "No Mail", email: null }, contact: null },
  ];
  const fetchSpy = vi.fn(async () => Response.json({ messageId: "m1" }));
  vi.stubGlobal("fetch", fetchSpy);
  const r = await sendColdEmail({ board: "sellers", contactIds: ["c1", "c2", "zz"], subject: "Hi {first_name}", body: "Hello {first_name} <b>" });
  expect(r).toEqual({ sent: 1, failed: [{ id: "c2", error: "No email address" }, { id: "zz", error: "Not on the Sellers board" }] });
  expect(fetchSpy).toHaveBeenCalledTimes(1);
  const [url, init] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toMatch(/\/conversations\/messages$/);
  expect(JSON.parse(String(init.body))).toEqual({ type: "Email", contactId: "c1", subject: "Hi Sam", html: "<p>Hello Sam &lt;b&gt;</p>" });
  const logs = calls.filter((c) => c.text.includes("INSERT INTO hub_cold_emails"));
  expect(logs.map((l) => l.values[5])).toEqual(["sent", "skipped", "skipped"]);
  expect(logs.every((l) => /^[0-9a-f-]{36}$/.test(String(l.values[0])))).toBe(true);
});

test("over 200 recipients: refused before any send", async () => {
  vi.stubEnv("GHL_API_TOKEN", "test-token");
  vi.stubEnv("GHL_LOCATION_ID", "test-loc");
  const fetchSpy = vi.fn();
  vi.stubGlobal("fetch", fetchSpy);
  const ids = Array.from({ length: 201 }, (_, i) => `c${i}`);
  await expect(sendColdEmail({ board: "buyers", contactIds: ids, subject: "s", body: "b" })).rejects.toThrow(/200/);
  expect(fetchSpy).not.toHaveBeenCalled();
});
