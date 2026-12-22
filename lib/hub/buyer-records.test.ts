import assert from "node:assert/strict";
import { test } from "vitest";
import type { DirectoryBuyer } from "./buyer-directory";
import { buildRecords, FIELD, mergeBuyer, splitAreas, type MirrorRow } from "./buyer-records";

const dir = (over: Partial<DirectoryBuyer>): DirectoryBuyer =>
  ({
    id: "rs1", name: "RS Name", company: "RS Co", rsCompany: "RS Co", contact: null, vip: false, phone: "(602) 555-0101", email: "a@x.com",
    states: ["AZ"], counties: [], cities: ["Phoenix"], tags: ["rs-tag"], funding: "Cash", closeTime: "1 week", titleCompany: null,
    minBeds: 3, minBaths: null, minSqft: null, maxSqft: null, minYear: null, notes: "local note", rsDeals: 4, deals: [],
    dealsLastYear: "5", proofOfFunds: null, strategies: [], propertyTypes: [], priceRanges: [], createdAt: 1, stage: "s1", ...over,
  }) as DirectoryBuyer;

const ids = new Map([[FIELD.areas, "f-areas"], [FIELD.funding, "f-fund"], [FIELD.minBeds, "f-beds"]]);
const row = (over: Partial<MirrorRow> = {}): MirrorRow => ({
  contactId: "c1",
  rsBuyerId: null,
  opp: { id: "o1", name: "Opp", stageId: "vip", status: "open", contactName: "Opp Name", company: null, phone: "+16025550101", email: null, tags: ["Hot"], createdAt: 5 },
  contact: {
    id: "c1", firstName: "Gina", lastName: "Lee", phone: "+16025550101", email: "a@x.com", companyName: "GHL Co", tags: ["Hot", "vip"],
    customFields: [{ id: "f-areas", value: "Mesa, Pinal County, az" }, { id: "f-fund", value: "Hard money" }],
  },
  ...over,
});

test("buying areas split into cities, counties and states", () => {
  assert.deepEqual(splitAreas("Mesa, Pinal County, az; gilbert"), { cities: ["Mesa", "Gilbert"], counties: ["Pinal"], states: ["AZ"] });
});

test("GHL wins for what it holds; REsimpli fills the gaps", () => {
  const b = mergeBuyer(row(), dir({}), ids, "vip");
  assert.equal(b.contactId, "c1");
  assert.equal(b.id, "rs1");
  assert.equal(b.name, "Gina Lee");
  assert.equal(b.company, "GHL Co");
  assert.deepEqual([b.cities, b.counties, b.states], [["Mesa"], ["Pinal"], ["AZ"]]);
  assert.equal(b.funding, "Hard money");
  assert.equal(b.minBeds, 3, "not in GHL → REsimpli's");
  assert.equal(b.closeTime, "1 week");
  assert.equal(b.vip, true, "VIP = open card in the VIP Buyers stage");
  assert.equal(b.rsDeals, 4);
  assert.deepEqual(b.tags, ["hot", "vip", "rs-tag"]);
});

test("VIP follows the pipeline stage, not the old local flag", () => {
  assert.equal(mergeBuyer(row({ opp: { ...row().opp!, stageId: "new" } }), dir({ vip: true }), ids, "vip").vip, false);
});

test("everyone shows once: linked by phone, GHL-only buyers and REsimpli-only buyers", () => {
  const ghlOnly = row({ contactId: "c2", opp: { ...row().opp!, id: "o2", phone: "4805550199" }, contact: { id: "c2", firstName: "New", phone: "4805550199" } });
  const rsOnly = dir({ id: "rs2", phone: "6235550000", email: null });
  const { buyers, newLinks } = buildRecords([row(), ghlOnly], [dir({}), rsOnly], ids, "vip");
  assert.deepEqual(buyers.map((b) => [b.id, b.contactId]), [["rs1", "c1"], ["g:c2", "c2"], ["rs2", null]]);
  assert.deepEqual(newLinks, [{ contactId: "c1", rsBuyerId: "rs1" }]);
});

test("a saved link wins, and one REsimpli buyer links to one contact", () => {
  const dup = row({ contactId: "c3", contact: { id: "c3", phone: "6025550101" } });
  const { buyers, newLinks } = buildRecords([row({ rsBuyerId: "rs1" }), dup], [dir({})], ids, null);
  assert.deepEqual(newLinks, []);
  assert.deepEqual(buyers.map((b) => b.id), ["rs1", "g:c3"]);
});

test("splitAreas: bare county names from the REsimpli import stay counties; state names become codes", () => {
  const a = splitAreas("Mesa, Pinal, PINAL COUNTY, Arizona, AZ", new Set(["pinal"]));
  assert.deepEqual(a, { cities: ["Mesa"], counties: ["Pinal"], states: ["AZ"] });
});

test("mergeBuyer: typed first/last name beats GHL's lowercase contactName; ranges keep their first number", () => {
  const r = row();
  r.contact = { ...r.contact!, contactName: "gina lee", customFields: [{ id: "f-beds", value: "3-4" }] };
  const b = mergeBuyer(r, null, ids, "vip");
  assert.equal(b.name, "Gina Lee");
  assert.equal(b.minBeds, 3);
});
