import assert from "node:assert/strict";
import { test } from "vitest";
import { esignStatus, esignStatusWhere, parseRange, parseTab, rangeStart } from "./esign-status";

// Mapping of Highlander Agreement.status -> E-Sign filter:
//   draft     -> waiting   (not emailed yet, still waiting on signatures)
//   sent      -> waiting
//   signed    -> signed    (legacy single-signer rows)
//   completed -> signed
//   void      -> cancelled
//   anything else -> waiting
test("drafts and sent agreements are waiting", () => {
  assert.equal(esignStatus({ status: "draft" }), "waiting");
  assert.equal(esignStatus({ status: "sent" }), "waiting");
});

test("signed and completed agreements are signed", () => {
  assert.equal(esignStatus({ status: "signed" }), "signed");
  assert.equal(esignStatus({ status: "completed" }), "signed");
});

test("voided agreements are cancelled", () => {
  assert.equal(esignStatus({ status: "void" }), "cancelled");
});

test("unknown statuses stay in waiting", () => {
  assert.equal(esignStatus({ status: "" }), "waiting");
  assert.equal(esignStatus({ status: "archived" }), "waiting");
});

test("the database filter matches the mapping", () => {
  assert.deepEqual(esignStatusWhere("signed"), { status: { in: ["signed", "completed"] } });
  assert.deepEqual(esignStatusWhere("cancelled"), { status: { in: ["void"] } });
  assert.deepEqual(esignStatusWhere("waiting"), { status: { notIn: ["signed", "completed", "void"] } });
  assert.deepEqual(esignStatusWhere("all"), {});
});

test("query params fall back to Waiting and Any time", () => {
  assert.equal(parseTab(undefined), "waiting");
  assert.equal(parseTab("signed"), "signed");
  assert.equal(parseTab("bogus"), "waiting");
  assert.equal(parseRange("30"), "30");
  assert.equal(parseRange("365"), "all");
});

test("range start is N days back, or none for any time", () => {
  const now = Date.UTC(2026, 11, 22);
  assert.equal(rangeStart("all", now), null);
  assert.equal(rangeStart("7", now)?.getTime(), now - 7 * 86_400_000);
});
