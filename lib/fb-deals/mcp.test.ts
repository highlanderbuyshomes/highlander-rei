import { describe, expect, it, vi } from "vitest";

vi.mock("./store", () => {
  const deals = [
    { id: "d1", status: "queued", city: "Avondale", area: "Garden Lakes", address: "1 W Main St, Avondale, AZ", caption: "Hi", headline: "H", where: {}, when: "next", price: 1, arv: 2, beds: 3, baths: 2, sqft: 1200, mlsNumber: "M1", hideAddress: true, postedAt: null, postUrl: null, groupPosts: [] },
    { id: "d2", status: "draft", city: "Mesa", area: "", address: "", caption: "", headline: "", where: {}, when: "next", postedAt: null },
  ];
  return {
    loadDeals: async () => deals,
    findDeal: async (id: string) => deals.find((d) => d.id === id) ?? null,
    updateDeal: async (id: string, patch: object) => ({ ...deals.find((d) => d.id === id), ...patch }),
    loadInquiries: async () => [],
    addInquiry: async (i: unknown) => i,
  };
});

vi.mock("./buyer-lead-ops", () => ({
  listMissedCalls: async () => ({ calls: [] }),
  listInboundTexts: async () => ({ texts: [] }),
  getConversation: async () => ({ items: [] }),
  lookupLead: async () => ({ found: false }),
  updateLead: async () => ({ ok: true }),
  sendBuyerSms: async () => ({ ok: true }),
  markHandled: async () => ({ ok: true }),
}));

import { handleRpc } from "./mcp";

const call = (name: string, args: object = {}) => handleRpc({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, "https://x");
const body = (r: unknown) => (r as { result: { content: { text: string }[]; isError?: boolean } }).result;

describe("Grok connector (MCP)", () => {
  it("introduces itself and lists its tools", async () => {
    const init = (await handleRpc({ jsonrpc: "2.0", id: 0, method: "initialize", params: { protocolVersion: "2025-06-18" } }, "https://x")) as { result: { protocolVersion: string; instructions: string } };
    expect(init.result.protocolVersion).toBe("2025-06-18");
    expect(init.result.instructions).toContain("(480) 919-2344");
    const list = (await handleRpc({ jsonrpc: "2.0", id: 2, method: "tools/list" }, "https://x")) as { result: { tools: { name: string }[] } };
    expect(list.result.tools.map((t) => t.name)).toEqual([
      "list_deals",
      "get_deal",
      "mark_posted",
      "report_inquiry",
      "list_inquiries",
      "list_missed_calls",
      "list_inbound_texts",
      "get_conversation",
      "lookup_lead",
      "update_contact",
      "send_sms",
      "mark_handled",
    ]);
    expect(init.result.instructions).toContain("Buyer Lead Manager");
  });

  it("answers nothing to notifications", async () => {
    expect(await handleRpc({ jsonrpc: "2.0", method: "notifications/initialized" }, "https://x")).toBeNull();
  });

  it("shows queued deals only, never drafts", async () => {
    const r = body(await call("list_deals"));
    expect(r.content[0].text).toContain("d1");
    expect(r.content[0].text).not.toContain("d2");
    expect(body(await call("get_deal", { id: "d2" })).isError).toBe(true);
  });

  it("logs a group post and refuses deals the agent hasn't okayed", async () => {
    const ok = body(await call("mark_posted", { id: "d1", group: "Phoenix Investors", post_url: "https://facebook.com/p/1" }));
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0].text).toContain("Phoenix Investors");
    expect(body(await call("mark_posted", { id: "d2", group: "X" })).isError).toBe(true);
  });

  it("needs a deal and text to report an inquiry", async () => {
    expect(body(await call("report_inquiry", { deal_id: "d1" })).isError).toBe(true);
    expect(body(await call("report_inquiry", { deal_id: "d1", text: "Still available?", name: "Ana" })).isError).toBeUndefined();
  });

  it("lists missed calls through the new read tool", async () => {
    const r = body(await call("list_missed_calls", { since: "2026-12-30T00:00:00.000Z" }));
    expect(r.isError).toBeUndefined();
    expect(r.content[0].text).toContain("calls");
  });
});
