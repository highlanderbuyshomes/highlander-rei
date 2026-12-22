import assert from "node:assert/strict";
import { test } from "vitest";
import { parseBoardPipelines, parseDealUrl, parseOrigins } from "./settings-validate";

test("deal url: empty means unset", () => {
  assert.deepEqual(parseDealUrl("  "), { ok: true, value: "" });
});
test("deal url: accepts absolute http(s), trimmed", () => {
  assert.deepEqual(parseDealUrl(" https://example.com/deals?x=1 "), { ok: true, value: "https://example.com/deals?x=1" });
  assert.equal(parseDealUrl("http://example.com").ok, true);
});
test("deal url: rejects other schemes and relative urls", () => {
  for (const u of ["javascript:alert(1)", "data:text/html,hi", "ftp://x.com", "/deals", "example.com", "https://", "JaVaScRiPt:alert(1)"]) {
    assert.equal(parseDealUrl(u).ok, false, u);
  }
});
test("origins: normalizes to origin, dedupes, one per line", () => {
  const r = parseOrigins("https://a.com/path\nhttps://a.com\r\nhttp://b.com:8080/x?y\n\n");
  assert.deepEqual(r, { ok: true, value: ["https://a.com", "http://b.com:8080"] });
});
test("origins: rejects non-http(s) and garbage", () => {
  assert.equal(parseOrigins("javascript:alert(1)").ok, false);
  assert.equal(parseOrigins("ftp://a.com").ok, false);
  assert.equal(parseOrigins("not a url").ok, false);
});
test("origins: max 20", () => {
  const many = Array.from({ length: 21 }, (_, i) => `https://s${i}.com`).join("\n");
  assert.equal(parseOrigins(many).ok, false);
  assert.equal(parseOrigins(many.split("\n").slice(0, 20).join("\n")).ok, true);
});
test("origins: empty is an empty list", () => {
  assert.deepEqual(parseOrigins(""), { ok: true, value: [] });
});
test("board pipelines: keeps only known boards with names, trims; blanks fall back to defaults", () => {
  const fd = new Map([["sellers", " Acquisitions "], ["buyers", ""], ["agents", "Agents"], ["bogus", "x"]]);
  assert.deepEqual(parseBoardPipelines((k) => fd.get(k) ?? null), { sellers: "Acquisitions", agents: "Agents" });
});
test("board pipelines: caps name length", () => {
  const r = parseBoardPipelines((k) => (k === "sellers" ? "x".repeat(300) : null));
  assert.equal(r.sellers?.length, 120);
});
