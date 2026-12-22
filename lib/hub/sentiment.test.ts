import assert from "node:assert/strict";
import { test } from "vitest";
import { classify } from "./sentiment";

test("opt-out beats everything", () => {
  assert.equal(classify("STOP"), "optout");
  assert.equal(classify("yes but unsubscribe me"), "optout");
  assert.equal(classify("please remove me"), "optout");
});

test("negative beats positive", () => {
  assert.equal(classify("not interested"), "negative");
  assert.equal(classify("no thanks, price is too high"), "negative");
  assert.equal(classify("wrong number"), "negative");
});

test("positive: interest, questions and short yeses", () => {
  assert.equal(classify("Yes send me the address"), "positive");
  assert.equal(classify("how much?"), "positive");
  assert.equal(classify("Is it still available"), "positive");
  assert.equal(classify("ok"), "positive");
  assert.equal(classify("anything new this week?"), "positive");
});

test("anything else is unsure", () => {
  assert.equal(classify("Thanks for reaching out"), "unsure");
  assert.equal(classify(""), "unsure");
});
