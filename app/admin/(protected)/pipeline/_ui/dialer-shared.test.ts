import assert from "node:assert/strict";
import { test } from "vitest";
import type { DirectoryBuyer } from "@/lib/hub/buyer-directory";
import { boardOutcomes, buyerTypes, callBlocked, eligible, formatPriceRange, isBookedAppointment, OUTCOMES, outcome, parsePriceRange, resultKind, stageFor } from "./dialer-shared";

const buyer = (id: string, over: Partial<DirectoryBuyer> = {}) => ({ id, name: `B ${id}`, phone: "6025550101", cities: [], states: [], ...over }) as DirectoryBuyer;
const DAY = 86_400_000;

test("eligible: skips no phone, wrong number/DNC forever, and recent calls by the chosen window", () => {
  const now = 100 * DAY;
  const buyers = [buyer("a"), buyer("b", { phone: null }), buyer("c"), buyer("d"), buyer("e")];
  const history = {
    c: [{ at: now - DAY, outcome: "no-answer" as const, status: null, note: null, by: null }],
    d: [{ at: now - 60 * DAY, outcome: "wrong-number" as const, status: null, note: null, by: null }],
    e: [{ at: now - 10 * DAY, outcome: "talked" as const, status: null, note: null, by: null }],
  };
  const r = eligible(buyers, history, { recentDays: 3 }, now);
  assert.deepEqual(r.queue.map((b) => b.id), ["a", "e"]);
  assert.deepEqual([r.noPhone, r.recent, r.blocked], [1, 1, 1]);
  assert.deepEqual(eligible(buyers, history, { recentDays: 0 }, now).queue.map((b) => b.id), ["a", "c", "e"]);
});

test("stageFor: a result moves the card to the stage with the same words, in any order", () => {
  const stages = [{ id: "1", name: "Walkthrough Scheduled" }, { id: "2", name: "Underwriting" }, { id: "3", name: "Deal Sent to Buyer" }];
  assert.equal(stageFor("Scheduled walkthrough", stages)?.id, "1");
  assert.equal(stageFor("Underwriting", stages)?.id, "2");
  assert.equal(stageFor("Deal sent", stages), null);
});

test("price ranges: bucket values read in as the span they cover; min/max save as one range", () => {
  assert.deepEqual(parsePriceRange(["$100k-$150k", "$150k-$200k", "$200-$250k"]), { priceMin: 100_000, priceMax: 250_000 });
  assert.deepEqual(parsePriceRange(["$200-$250k", "More than $250k"]), { priceMin: 200_000, priceMax: null });
  assert.deepEqual(parsePriceRange(["Less than $50,000"]), { priceMin: null, priceMax: 50_000 });
  assert.deepEqual(parsePriceRange([]), { priceMin: null, priceMax: null });
  assert.deepEqual(formatPriceRange(150_000, 300_000), ["$150k-$300k"]);
  assert.deepEqual(formatPriceRange(1_250_000, null), ["More than $1.25M"]);
  assert.deepEqual(formatPriceRange(null, 75_000), ["Less than $75k"]);
  assert.deepEqual(formatPriceRange(null, null), []);
});

test("buyerTypes: reads tags, buy box strategy and notes; nothing found is empty", () => {
  const ids = (b: { tags: string[]; strategies: string[]; notes: string }) => buyerTypes(b).map((t) => t.id);
  assert.deepEqual(ids({ tags: ["cash", "wholesaler"], strategies: [], notes: "" }), ["wholesaler"]);
  assert.deepEqual(ids({ tags: [], strategies: ["Fix and flip", "Rental property"], notes: "" }), ["flipper", "hold"]);
  assert.deepEqual(ids({ tags: [], strategies: [], notes: "Does BRRRR in Mesa, some Airbnb" }), ["hold"]);
  assert.deepEqual(ids({ tags: ["buy & hold", "creative buyer", "retail buyer"], strategies: [], notes: "" }), ["hold", "creative", "retail"]);
  assert.deepEqual(ids({ tags: ["wholetail"], strategies: [], notes: "" }), []);
  assert.deepEqual(ids({ tags: ["developer"], strategies: [], notes: "" }), ["developer"]);
  assert.deepEqual(ids({ tags: ["vip"], strategies: ["Other"], notes: "Great guy" }), []);
  assert.equal(buyerTypes({ tags: ["wholesaler"], strategies: [], notes: "" })[0].from, "tag “wholesaler”");
});

test("retail buyer outcomes: each matches only its own stage; older results still read", () => {
  const stages = ["Home Search", "Showings", "Scheduled Showings", "Writing Offer", "Booked Appointment"].map((name, i) => ({ id: String(i), name }));
  assert.equal(stageFor(OUTCOMES.find((o) => o.id === "showings")!.label, stages)?.name, "Showings");
  assert.equal(stageFor(OUTCOMES.find((o) => o.id === "scheduled-showings")!.label, stages)?.name, "Scheduled Showings");
  assert.equal(stageFor(OUTCOMES.find((o) => o.id === "writing-offer")!.label, stages)?.name, "Writing Offer");
  assert.equal(outcome("vip")?.label, "VIP Buyer");
  assert.equal(outcome("follow-up")?.label, "Follow up made");
});

test("isBookedAppointment: stages named like a booked appointment", () => {
  for (const l of ["Booked Appointment", "Appointment Booked", "Appt booked", "BOOKED APPOINTMENTS"]) assert.equal(isBookedAppointment(l), true, l);
  for (const l of ["Scheduled walkthrough", "Appointment", "Booked", "Underwriting", null, undefined]) assert.equal(isBookedAppointment(l), false, String(l));
});

test("boardOutcomes: each board's own results, in order; Buyers unchanged", () => {
  assert.deepEqual(boardOutcomes("sellers").map((o) => o.label), [
    "Contacted", "Interested", "Cash Offer", "Listing", "Creative Finance", "Offer Made", "Appointment Scheduled", "Agreement Signed", "Follow Up", "Other",
  ]);
  assert.deepEqual(boardOutcomes("investors").map((o) => o.label), [
    "Contacted", "Interested", "Deal Sent", "Assigned", "EMD In", "Walkthrough Scheduled", "Follow Up", "Not Interested", "Other",
  ]);
  assert.deepEqual(boardOutcomes("agents").map((o) => o.label), ["New Lead", "Contacted", "Investor Friendly", "Deal Sent", "Other"]);
  assert.deepEqual(boardOutcomes("buyers").map((o) => o.id), OUTCOMES.map((o) => o.id));
  // History reads right on any board.
  assert.equal(outcome("investor:emd-in")?.label, "EMD In");
});

test("resultKind: appointment and walkthrough ask for more; older Booked appointment stages still do", () => {
  assert.equal(resultKind("seller:appointment"), "appointment");
  assert.equal(resultKind("investor:walkthrough"), "walkthrough");
  assert.equal(resultKind("seller:contacted"), null);
  assert.equal(resultKind("stage:Booked Appointment"), "appointment");
});

test("callBlocked: DNC, wrong number and disconnected tags block calls on every board", () => {
  assert.equal(callBlocked({ tags: ["DNC"] }), "Do not call");
  assert.equal(callBlocked({ tags: ["wrong-number"] }), "Wrong number");
  assert.equal(callBlocked({ tags: ["vip"] }), null);
  const now = 100 * DAY;
  const res = eligible([buyer("a", { tags: ["dnc"] }), buyer("b", { tags: [] })], {}, { recentDays: 0 }, now);
  assert.deepEqual(res.queue.map((b) => b.id), ["b"]);
  assert.equal(res.blocked, 1);
});

test("only New Lead and Contacted put a Deal Search agent on Agent Outreach", async () => {
  const { AGENT_CARD_RESULTS, AGENT_OUTCOMES } = await import("./dialer-shared");
  assert.deepEqual(AGENT_OUTCOMES.filter((o) => AGENT_CARD_RESULTS.has(o.id)).map((o) => o.label), ["New Lead", "Contacted"]);
});
