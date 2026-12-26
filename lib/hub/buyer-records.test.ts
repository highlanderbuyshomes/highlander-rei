import { expect, test } from "vitest";
import { buildRecords, FIELD, mergeBuyer, splitAreas, type MirrorRow } from "./buyer-records";

const ids = new Map([
  [FIELD.areas, "f-areas"],
  [FIELD.funding, "f-fund"],
  [FIELD.minBeds, "f-beds"],
]);
const row = (over: Partial<MirrorRow> = {}): MirrorRow => ({
  contactId: "c1",
  opp: { id: "o1", name: "Opp", stageId: "vip", status: "open", contactName: "Opp Name", company: null, phone: "+16025550101", email: null, tags: ["Hot"], createdAt: 5 },
  contact: {
    id: "c1", firstName: "Gina", lastName: "Lee", phone: "+16025550101", email: "a@x.com", companyName: "GHL Co", tags: ["Hot", "vip"],
    customFields: [{ id: "f-areas", value: "Mesa, Pinal County, az" }, { id: "f-fund", value: "Hard money" }],
  },
  ...over,
});

test("buying areas split into cities, counties and states", () => {
  expect(splitAreas("Mesa, Pinal County, az; gilbert")).toEqual({ cities: ["Mesa", "Gilbert"], counties: ["Pinal"], states: ["AZ"] });
});

test("the record is read from the GHL contact and card", () => {
  const b = mergeBuyer(row(), ids, "vip");
  expect(b.id).toBe("g:c1");
  expect(b.contactId).toBe("c1");
  expect(b.name).toBe("Gina Lee");
  expect(b.company).toBe("GHL Co");
  expect([b.cities, b.counties, b.states]).toEqual([["Mesa"], ["Pinal"], ["AZ"]]);
  expect(b.funding).toBe("Hard money");
  expect(b.minBeds).toBeNull();
  expect(b.tags).toEqual(["hot", "vip"]);
  expect(b.createdAt).toBe(5);
});

test("VIP = an open card in the VIP stage", () => {
  expect(mergeBuyer(row(), ids, "vip").vip).toBe(true);
  expect(mergeBuyer(row({ opp: { ...row().opp!, stageId: "new" } }), ids, "vip").vip).toBe(false);
  expect(mergeBuyer(row({ opp: { ...row().opp!, status: "won" } }), ids, "vip").vip).toBe(false);
  expect(mergeBuyer(row(), ids, null).vip).toBe(false);
});

test("a contact without a GHL contact copy falls back to the card's details", () => {
  const b = mergeBuyer(row({ contact: null }), ids, "vip");
  expect(b.name).toBe("Opp Name");
  expect(b.phone).toBe("+16025550101");
  expect(b.tags).toEqual(["hot"]);
});

test("buildRecords: one record per mirrored contact, in order", () => {
  const other = row({ contactId: "c2", opp: { ...row().opp!, id: "o2", phone: "4805550199" }, contact: { id: "c2", firstName: "New", phone: "4805550199" } });
  expect(buildRecords([row(), other], ids, "vip").map((b) => [b.id, b.contactId])).toEqual([
    ["g:c1", "c1"],
    ["g:c2", "c2"],
  ]);
});

test("splitAreas: bare county names that are known stay counties; state names become codes", () => {
  expect(splitAreas("Mesa, Pinal, PINAL COUNTY, Arizona, AZ", new Set(["pinal"]))).toEqual({ cities: ["Mesa"], counties: ["Pinal"], states: ["AZ"] });
});

test("mergeBuyer: typed first/last name beats GHL's lowercase contactName; ranges keep their first number", () => {
  const r = row();
  r.contact = { ...r.contact!, contactName: "gina lee", customFields: [{ id: "f-beds", value: "3-4" }] };
  const b = mergeBuyer(r, ids, "vip");
  expect(b.name).toBe("Gina Lee");
  expect(b.minBeds).toBe(3);
});

test("records carry the card's stage and name, the contact's address and source (List View columns)", () => {
  const b = mergeBuyer(row({ contact: { ...row().contact!, address1: "12 Elm St", city: "Mesa", state: "AZ", postalCode: "85201", source: "Facebook" } }), ids, null);
  expect(b).toMatchObject({ stageId: "vip", oppName: "Opp", address: "12 Elm St, Mesa, AZ 85201", source: "Facebook" });
  expect(mergeBuyer(row({ contact: null }), ids, null)).toMatchObject({ address: null, source: null });
});
