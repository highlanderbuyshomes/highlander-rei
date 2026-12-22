import { afterEach, expect, test, vi } from "vitest";

const calls: { text: string; values: unknown[] }[] = [];
let boardRows: Record<string, unknown>[] = [];
let sentRows: Record<string, unknown>[] = [];
vi.mock("./db", () => ({
  ensureSchema: async () => {},
  sql: Object.assign(
    (strings: TemplateStringsArray, ...values: unknown[]) => {
      const text = strings.join("?");
      calls.push({ text, values });
      return Promise.resolve(text.includes("FROM hub_cold_emails") ? sentRows : text.startsWith("SELECT") ? boardRows : []);
    },
    { unsafe: (s: string) => s },
  ),
}));

const { sendColdEmail, personalize } = await import("./cold-email");

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  calls.length = 0;
  sentRows = [];
});

test("no GHL: every recipient failed with 'GHL not connected', nothing sent or recorded", async () => {
  vi.stubEnv("GHL_API_TOKEN", "");
  vi.stubEnv("GHL_LOCATION_ID", "");
  const fetchSpy = vi.fn();
  vi.stubGlobal("fetch", fetchSpy);
  const r = await sendColdEmail({ board: "sellers", contactIds: ["c1", "c2"], subject: "Hi", body: "Hello {first_name}" });
  expect(r).toEqual({ sent: 0, failed: [{ id: "c1", error: "GHL not connected", status: "failed" }, { id: "c2", error: "GHL not connected", status: "failed" }] });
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
  const r = await sendColdEmail({ board: "sellers", contactIds: ["c1", "c2", "zz"], subject: "Hi {first_name}", body: "Hello {first_name} <b>" }, "user-1", { gapMs: 0 });
  expect(r).toEqual({
    sent: 1,
    failed: [
      { id: "c2", error: "No email address", status: "skipped" },
      { id: "zz", error: "Not on the Sellers board", status: "skipped" },
    ],
  });
  expect(fetchSpy).toHaveBeenCalledTimes(1);
  const [url, init] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toMatch(/\/conversations\/messages$/);
  expect(JSON.parse(String(init.body))).toEqual({ type: "Email", contactId: "c1", subject: "Hi Sam", html: "<p>Hello Sam &lt;b&gt;</p>" });
  const logs = calls.filter((c) => c.text.includes("INSERT INTO hub_cold_emails"));
  expect(logs.map((l) => l.values[5])).toEqual(["sent", "skipped", "skipped"]);
  expect(logs.every((l) => /^[0-9a-f-]{36}$/.test(String(l.values[0])))).toBe(true);
  expect(logs[0].values[7]).toBe("user-1");
  expect((init as RequestInit).signal).toBeInstanceOf(AbortSignal);
});

const connect = () => {
  vi.stubEnv("GHL_API_TOKEN", "test-token");
  vi.stubEnv("GHL_LOCATION_ID", "test-loc");
  boardRows = ["a", "b", "c", "d"].map((id) => ({ contact_id: id, opp: { contactName: `P ${id}` }, contact: { firstName: id, email: `${id}@example.com` } }));
};

test("time budget: stops starting sends once used up; the rest come back not_sent and unrecorded", async () => {
  connect();
  let t = 0;
  // Each send takes 100 s on the injected clock; budget 150 s -> a and b go, c and d don't.
  const fetchSpy = vi.fn(async () => {
    t += 100_000;
    return Response.json({ messageId: "m" });
  });
  vi.stubGlobal("fetch", fetchSpy);
  const r = await sendColdEmail({ board: "buyers", contactIds: ["a", "b", "c", "d"], subject: "S", body: "B" }, "u", { now: () => t, budgetMs: 150_000, gapMs: 0 });
  expect(r.sent).toBe(2);
  expect(r.failed).toEqual([
    { id: "c", error: "Not sent (time limit) — send again", status: "not_sent" },
    { id: "d", error: "Not sent (time limit) — send again", status: "not_sent" },
  ]);
  expect(fetchSpy).toHaveBeenCalledTimes(2);
  const logged = calls.filter((c) => c.text.includes("INSERT INTO hub_cold_emails")).map((c) => c.values[2]);
  expect(logged).toEqual(["a", "b"]);
});

test("resend guard: same board + contact + subject sent in the last 12 h is skipped as Already sent", async () => {
  connect();
  sentRows = [{ contact_id: "a" }, { contact_id: "c" }];
  const fetchSpy = vi.fn(async () => Response.json({ messageId: "m" }));
  vi.stubGlobal("fetch", fetchSpy);
  const r = await sendColdEmail({ board: "buyers", contactIds: ["a", "b", "c"], subject: "Same", body: "B" }, "u", { gapMs: 0 });
  expect(r).toEqual({ sent: 1, failed: [{ id: "a", error: "Already sent", status: "skipped" }, { id: "c", error: "Already sent", status: "skipped" }] });
  expect(fetchSpy).toHaveBeenCalledTimes(1);
  const guard = calls.find((c) => c.text.includes("FROM hub_cold_emails"))!;
  expect(guard.text).toMatch(/status = 'sent' AND sent_at > now\(\) - interval '12 hours'/);
  expect(guard.values).toEqual(["buyers", "Same", ["a", "b", "c"]]);
});

test("subject: line breaks and tabs from the template or a name are flattened", async () => {
  connect();
  boardRows = [{ contact_id: "a", opp: null, contact: { firstName: "Al\nX", email: "a@example.com" } }];
  const fetchSpy = vi.fn(async () => Response.json({ messageId: "m" }));
  vi.stubGlobal("fetch", fetchSpy);
  await sendColdEmail({ board: "buyers", contactIds: ["a"], subject: "Hi\t{first_name}\r\n", body: "B" }, "u", { gapMs: 0 });
  const [, init] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
  expect(JSON.parse(String(init.body)).subject).toBe("Hi Al X");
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
