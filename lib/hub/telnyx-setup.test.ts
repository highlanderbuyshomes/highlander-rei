import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const kvSet = vi.fn<(...a: unknown[]) => Promise<void>>(async () => {});
vi.mock("./db", () => ({ kvSet: (...a: unknown[]) => kvSet(...a) }));

import { setupTelnyxNumbers } from "./telnyx-setup";

type Num = { id: string; phone_number: string; connection_id: string | null; messaging_profile_id: string | null };
let patches: { url: string; body: Record<string, unknown> }[] = [];

function mockTelnyx(nums: Num[]) {
  patches = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (!init?.method || init.method === "GET") return new Response(JSON.stringify({ data: nums.map((n) => ({ ...n, status: "active" })) }));
      patches.push({ url, body: JSON.parse(String(init.body)) });
      return new Response("{}", { status: 200 });
    }),
  );
}

beforeEach(() => {
  process.env.TELNYX_API_KEY = "k";
  process.env.TELNYX_CONNECTION_ID = "HL_CONN";
  process.env.TELNYX_MESSAGING_PROFILE_ID = "HL_PROF";
  kvSet.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe("setupTelnyxNumbers", () => {
  it("moves a number on another voice app (e.g. My Dialer) to Highlander's", async () => {
    mockTelnyx([{ id: "n1", phone_number: "+14805550001", connection_id: "MY_DIALER", messaging_profile_id: "HL_PROF" }]);
    const r = await setupTelnyxNumbers();
    expect(patches).toEqual([{ url: expect.stringMatching(/\/phone_numbers\/n1$/), body: { connection_id: "HL_CONN" } }]);
    expect(r?.moved).toEqual(["+14805550001"]);
    expect(r?.numbers[0]).toMatchObject({ voice: true, texting: true });
  });

  it("puts a number on another messaging profile, or none, on Highlander's", async () => {
    mockTelnyx([
      { id: "n2", phone_number: "+14805550002", connection_id: "HL_CONN", messaging_profile_id: "OTHER" },
      { id: "n3", phone_number: "+14805550003", connection_id: "HL_CONN", messaging_profile_id: null },
    ]);
    const r = await setupTelnyxNumbers();
    expect(patches.map((p) => [p.url.replace(/.*phone_numbers/, ""), p.body])).toEqual([
      ["/n2/messaging", { messaging_profile_id: "HL_PROF" }],
      ["/n3/messaging", { messaging_profile_id: "HL_PROF" }],
    ]);
    expect(r?.moved).toEqual(["+14805550002", "+14805550003"]);
    expect(r?.numbers.every((n) => n.texting)).toBe(true);
  });

  it("leaves a number that's already all Highlander alone", async () => {
    mockTelnyx([{ id: "n4", phone_number: "+14805550004", connection_id: "HL_CONN", messaging_profile_id: "HL_PROF" }]);
    const r = await setupTelnyxNumbers();
    expect(patches).toEqual([]);
    expect(r?.moved).toEqual([]);
  });

  it("remembers every active number as a Highlander line", async () => {
    mockTelnyx([
      { id: "n4", phone_number: "+14805550004", connection_id: "HL_CONN", messaging_profile_id: "HL_PROF" },
      { id: "n5", phone_number: "+14805550005", connection_id: null, messaging_profile_id: null },
    ]);
    await setupTelnyxNumbers();
    expect(kvSet).toHaveBeenCalledWith("telnyx_numbers", ["+14805550004", "+14805550005"]);
  });
});
