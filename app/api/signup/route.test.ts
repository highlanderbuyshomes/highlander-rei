import { beforeEach, expect, test, vi } from "vitest";

const saved: unknown[] = [];
const scheduled: (() => unknown)[] = [];
let kv: Record<string, unknown> = {};
vi.mock("@/lib/hub/db", () => ({ kvGet: async (k: string) => kv[k] ?? null }));
vi.mock("@/lib/hub/signups", async (orig) => ({
  ...(await orig<typeof import("@/lib/hub/signups")>()),
  saveSignup: async (s: unknown) => {
    saved.push(s);
    return "row-1";
  },
  syncSignupToGhl: vi.fn(async () => {}),
}));
const alertNewLead = vi.fn<(...a: unknown[]) => Promise<void>>(async () => {});
vi.mock("@/lib/hub/alerts", () => ({ alertNewLead: (...a: unknown[]) => alertNewLead(...a) }));
vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), after: (fn: () => unknown) => scheduled.push(fn) }));

const { POST, OPTIONS } = await import("./route");
const { syncSignupToGhl } = await import("@/lib/hub/signups");

const req = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/signup", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });

beforeEach(() => {
  saved.length = 0;
  scheduled.length = 0;
  kv = {};
  vi.mocked(syncSignupToGhl).mockClear();
  alertNewLead.mockClear();
});

test("valid signup: a new-lead phone alert is scheduled after the response", async () => {
  await POST(req({ name: "Sam", email: "sam@example.com" }));
  expect(alertNewLead).not.toHaveBeenCalled();
  for (const fn of scheduled) await fn();
  expect(alertNewLead).toHaveBeenCalledWith({ name: "Sam", source: "Website signup" });
});

test("missing email and phone: 400, nothing saved", async () => {
  const res = await POST(req({ name: "Sam" }));
  expect(res.status).toBe(400);
  expect(saved).toEqual([]);
});

test("valid signup: saved, GHL scheduled after the response, deal URL returned", async () => {
  kv = { signup_deal_url: "https://example.com/deal" };
  const res = await POST(req({ name: "Sam", email: "Sam@Example.com" }));
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ ok: true, dealUrl: "https://example.com/deal" });
  expect(saved).toEqual([{ name: "Sam", email: "sam@example.com", phone: null, source: "" }]);
  expect(syncSignupToGhl).not.toHaveBeenCalled();
  await scheduled[0]();
  expect(syncSignupToGhl).toHaveBeenCalledWith("row-1", saved[0]);
});

test("no deal URL set: dealUrl null", async () => {
  expect(await (await POST(req({ phone: "6025550100" }))).json()).toEqual({ ok: true, dealUrl: null });
});

test("honeypot filled: 200 but nothing saved", async () => {
  const res = await POST(req({ email: "bot@x.co", website: "spam.example" }));
  expect(res.status).toBe(200);
  expect(saved).toEqual([]);
  expect(scheduled).toEqual([]);
});

test("not JSON, bad JSON, or too big: rejected", async () => {
  expect((await POST(req({ email: "a@b.co" }, { "content-type": "text/plain" }))).status).toBe(415);
  expect((await POST(req("{nope"))).status).toBe(400);
  expect((await POST(req({ email: "a@b.co", name: "x".repeat(11_000) }))).status).toBe(413);
  expect(saved).toEqual([]);
});

test("CORS: only allowed origins get the header; preflight answered", async () => {
  kv = { signup_origins: ["https://stevenculebro.com"] };
  const ok = await POST(req({ email: "a@b.co" }, { origin: "https://stevenculebro.com" }));
  expect(ok.headers.get("access-control-allow-origin")).toBe("https://stevenculebro.com");
  const other = await POST(req({ email: "a@b.co" }, { origin: "https://evil.example" }));
  expect(other.headers.get("access-control-allow-origin")).toBeNull();
  const pre = await OPTIONS(new Request("http://localhost/api/signup", { method: "OPTIONS", headers: { origin: "https://stevenculebro.com" } }));
  expect(pre.status).toBe(204);
  expect(pre.headers.get("access-control-allow-methods")).toContain("POST");
  const preBad = await OPTIONS(new Request("http://localhost/api/signup", { method: "OPTIONS", headers: { origin: "https://evil.example" } }));
  expect(preBad.headers.get("access-control-allow-origin")).toBeNull();
});
