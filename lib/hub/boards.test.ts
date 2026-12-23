// From the THC admin's src/lib/boards.test.ts, for Highlander's four boards (node:test → vitest).
import assert from "node:assert/strict";
import { test } from "vitest";
import { BOARDS, boardHref, boardOf, isBoardKey, missingPipelineMessage, pickPipeline, pipelineName } from "./boards";

const p = (name: string) => ({ id: name.toLowerCase().replace(/\s+/g, "-"), name });

test("four boards, in subtab order", () => {
  assert.deepEqual(
    BOARDS.map((b) => b.key),
    ["sellers", "buyers", "agents", "investors"],
  );
  assert.deepEqual(
    BOARDS.map((b) => b.label),
    ["Sellers", "Buyers", "Agent Outreach", "Investors"],
  );
});

test("buyer-only extras are on Buyers alone", () => {
  assert.equal(boardOf("buyers").buyerExtras, true);
  assert.deepEqual(
    BOARDS.filter((b) => b.buyerExtras).map((b) => b.key),
    ["buyers"],
  );
});

test("default GHL pipeline names", () => {
  assert.deepEqual(
    BOARDS.map((b) => b.ghlPipeline),
    ["Sellers", "Buyers", "Agent Outreach", "Investors"],
  );
});

test("boards keep their own local copy, sync key and route", () => {
  assert.deepEqual(
    BOARDS.map((b) => b.table),
    ["hub_ghl_sellers", "hub_ghl_buyers", "hub_ghl_agents", "hub_ghl_investors"],
  );
  assert.equal(new Set(BOARDS.map((b) => b.syncKey)).size, 4);
  assert.equal(boardHref("pipeline", "agents"), "/admin/pipeline/agents");
  assert.equal(boardHref("list", "sellers"), "/admin/list/sellers");
  assert.equal(boardHref("inbox", "buyers", "ghl:a b"), "/admin/inbox/buyers?c=ghl%3Aa%20b");
  // Anything unknown is Buyers.
  assert.equal(boardOf(undefined).key, "buyers");
  assert.equal(boardOf("nope").key, "buyers");
  assert.equal(isBoardKey("investors"), true);
  assert.equal(isBoardKey("deals"), false);
});

test("a board picks the GHL pipeline with its name, any case and spacing, else one containing it", () => {
  const all = [p("Sellers"), p("Cash Buyers"), p("agent  outreach"), p("Investors")];
  assert.equal(pickPipeline(all, "sellers")?.name, "Sellers");
  assert.equal(pickPipeline(all, "buyers")?.name, "Cash Buyers");
  assert.equal(pickPipeline(all, "agents")?.name, "agent  outreach");
  assert.equal(pickPipeline([p("Buyers"), p("Buyers 2")], "buyers")?.name, "Buyers");
});

test("no fallback: a missing pipeline is null and says which name it looked for", () => {
  assert.equal(pickPipeline([p("Buyers"), p("Sellers")], "investors"), null);
  assert.equal(pickPipeline([], "buyers"), null);
  assert.equal(missingPipelineMessage("investors"), "Pipeline not found in GHL: Investors");
});

test("kv board_pipelines overrides a board's pipeline name", () => {
  const names = { sellers: "Acquisitions", buyers: "  " };
  assert.equal(pipelineName("sellers", names), "Acquisitions");
  assert.equal(pipelineName("buyers", names), "Buyers");
  assert.equal(pickPipeline([p("Sellers"), p("Acquisitions")], "sellers", names)?.name, "Acquisitions");
  assert.equal(missingPipelineMessage("sellers", names), "Pipeline not found in GHL: Acquisitions");
});
