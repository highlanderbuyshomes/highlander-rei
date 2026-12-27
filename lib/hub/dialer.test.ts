import assert from "node:assert/strict";
import { test } from "vitest";
import {
  DEFAULT_OUTCOMES,
  MAX_LIST_ROWS,
  bumpActivity,
  buildQueue,
  matchColumns,
  normalizePhone,
  outcomePlan,
  parseCsv,
  parseOutcomeTags,
  resumeIndex,
  rowsFromCsv,
  matchPhoneColumns,
  cleanListRows,
  tagSearchFilters,
  upsertPayload,
  uploadTags,
  validTagRule,
  type DialContact,
} from "./dialer";

test("parseCsv: quotes, escaped quotes, commas and newlines inside quotes, CRLF, BOM, blank lines", () => {
  const text = '﻿Name,Phone,Notes\r\n"Doe, Jane",(602) 555-0101,"said ""hi""\nthen left"\r\n\r\nBob,6025550102,\n';
  assert.deepEqual(parseCsv(text), [
    ["Name", "Phone", "Notes"],
    ["Doe, Jane", "(602) 555-0101", 'said "hi"\nthen left'],
    ["Bob", "6025550102", ""],
  ]);
});

test("matchColumns: case-insensitive aliases, first match wins, unknown columns ignored", () => {
  const m = matchColumns(["First Name", "LAST", "Mobile Phone", "Phone 2", "E-mail", "Property Address", "City", "ST", "Zip Code", "Junk"]);
  assert.deepEqual(m, { name: null, first: 0, last: 1, phone: 2, email: 4, address: 5, city: 6, state: 7, zip: 8 });
  const n = matchColumns(["full name", "cell", "postal"]);
  assert.equal(n.name, 0);
  assert.equal(n.phone, 1);
  assert.equal(n.zip, 2);
});

test("normalizePhone: US numbers to +1XXXXXXXXXX; junk and bad area codes are null", () => {
  assert.equal(normalizePhone("(602) 555-0101"), "+16025550101");
  assert.equal(normalizePhone("1-602-555-0101"), "+16025550101");
  assert.equal(normalizePhone("+1 602.555.0101"), "+16025550101");
  assert.equal(normalizePhone("555-0101"), null);
  assert.equal(normalizePhone("102-555-0101"), null);
  assert.equal(normalizePhone("44 20 7946 0958"), null);
  assert.equal(normalizePhone(""), null);
  assert.equal(normalizePhone(null), null);
});

test("rowsFromCsv: maps columns, joins first/last, dedupes by phone, counts dropped rows", () => {
  const rows = [
    ["First", "Last", "Phone", "Email", "Address", "City", "State", "Zip"],
    ["Jane", "Doe", "602-555-0101", "JANE@example.com ", "1 Main St", "Mesa", "az", "85203"],
    ["Janet", "Doe", "(602) 555 0101", "", "", "", "", ""],
    ["No", "Phone", "", "", "", "", "", ""],
    ["Bad", "Phone", "555-0101", "", "", "", "", ""],
    ["Bob", "", "4805550102", "", "", "", "", ""],
  ];
  const r = rowsFromCsv(rows, matchColumns(rows[0]));
  assert.equal(r.rows.length, 2);
  assert.deepEqual(r.rows[0], { name: "Jane Doe", phone: "+16025550101", email: "jane@example.com", address: "1 Main St", city: "Mesa", state: "AZ", zip: "85203" });
  assert.equal(r.rows[1].name, "Bob");
  assert.equal(r.noPhone, 2);
  assert.equal(r.dupes, 1);
  assert.equal(r.truncated, 0);
});

test("rowsFromCsv: a full-name column wins over first/last; caps at MAX_LIST_ROWS", () => {
  const head = ["Name", "First", "Phone"];
  const body = Array.from({ length: MAX_LIST_ROWS + 5 }, (_, i) => [`P ${i}`, "x", `602${String(1000000 + i).slice(-7)}`]);
  const r = rowsFromCsv([head, ...body], matchColumns(head));
  assert.equal(r.rows.length, MAX_LIST_ROWS);
  assert.equal(r.rows[0].name, "P 0");
  assert.equal(r.truncated, 5);
});

test("rowsFromCsv: no phone column means every row is dropped", () => {
  const r = rowsFromCsv([["Name"], ["A"], ["B"]], matchColumns(["Name"]));
  assert.equal(r.rows.length, 0);
  assert.equal(r.noPhone, 2);
});

test("tagSearchFilters: ANY → OR group, ALL → one filter each, NONE → not_eq; tags cleaned", () => {
  assert.deepEqual(tagSearchFilters({ any: ["Hot", "warm "], all: [], none: [] }), [
    { group: "OR", filters: [{ field: "tags", operator: "eq", value: "hot" }, { field: "tags", operator: "eq", value: "warm" }] },
  ]);
  assert.deepEqual(tagSearchFilters({ any: ["hot"], all: ["phoenix", "seller"], none: ["dialer-dnc"] }), [
    { field: "tags", operator: "eq", value: "hot" },
    { field: "tags", operator: "eq", value: "phoenix" },
    { field: "tags", operator: "eq", value: "seller" },
    { field: "tags", operator: "not_eq", value: "dialer-dnc" },
  ]);
});

test("validTagRule: needs an include tag, caps sizes, cleans", () => {
  assert.equal(validTagRule({ any: [], all: [], none: ["x"] }), null);
  assert.deepEqual(validTagRule({ any: [" A ", "a"], all: [], none: [] }), { any: ["a"], all: [], none: [] });
  assert.equal(validTagRule({ any: Array.from({ length: 30 }, (_, i) => `t${i}`), all: [], none: [] }), null);
  assert.equal(validTagRule({ any: ["ok"], all: "nope" as unknown as string[], none: [] }), null);
});

test("outcomePlan: adds the chosen tag, removes the other dialer tags, DNC sets dnd and skip", () => {
  const p = outcomePlan(DEFAULT_OUTCOMES, "hot");
  assert.ok(p);
  assert.deepEqual(p.add, ["dialer-hot"]);
  assert.equal(p.remove.includes("dialer-hot"), false);
  assert.equal(p.remove.length, DEFAULT_OUTCOMES.length - 1);
  assert.equal(p.dnd, false);
  assert.equal(p.skip, false);
  const d = outcomePlan(DEFAULT_OUTCOMES, "dnc")!;
  assert.deepEqual(d.add, ["dialer-dnc"]);
  assert.equal(d.dnd, true);
  assert.equal(d.skip, true);
  assert.equal(outcomePlan(DEFAULT_OUTCOMES, "made-up"), null);
});

test("outcomePlan: two outcomes sharing a tag never remove the tag being added", () => {
  const cfg = DEFAULT_OUTCOMES.map((o) => (o.id === "voicemail" ? { ...o, tag: "dialer-no-answer" } : o));
  const p = outcomePlan(cfg, "no-answer")!;
  assert.equal(p.remove.includes("dialer-no-answer"), false);
});

test("parseOutcomeTags: keeps ids, cleans tags, rejects blanks, duplicates and odd characters", () => {
  const get = (over: Record<string, string>) => (k: string) => over[k] ?? null;
  const ok = parseOutcomeTags(get({ "tag:hot": " Hot Lead ", "label:hot": "Hot!" }));
  assert.ok(ok.ok);
  if (!ok.ok) return;
  const hot = ok.value.find((o) => o.id === "hot")!;
  assert.equal(hot.tag, "hot lead");
  assert.equal(hot.label, "Hot!");
  assert.equal(ok.value.find((o) => o.id === "dnc")!.tag, "dialer-dnc");
  assert.equal(parseOutcomeTags(get({ "tag:hot": "dialer-dnc" })).ok, false);
  assert.equal(parseOutcomeTags(get({ "tag:hot": "<script>" })).ok, false);
  assert.equal(parseOutcomeTags(get({ "tag:hot": "x".repeat(60) })).ok, false);
});

const c = (key: string, phone: string | null, extra: Partial<DialContact> = {}): DialContact => ({
  key,
  contactId: null,
  name: key,
  phone,
  email: null,
  address: null,
  board: null,
  stage: null,
  tags: [],
  lastCalledAt: null,
  lastOutcome: null,
  ...extra,
});

test("buildQueue: drops no-phone, DNC and recent; dedupes phones; never-called first, then oldest call", () => {
  const now = Date.UTC(2026, 11, 23);
  const day = 86_400_000;
  const q = buildQueue(
    [
      c("a", "+16025550101", { lastCalledAt: now - 5 * day }),
      c("b", null),
      c("c", "+16025550102"),
      c("d", "+16025550103", { lastCalledAt: now - 3600_000 }),
      c("e", "+16025550104", { tags: ["dialer-dnc"] }),
      c("f", "+16025550105", { lastCalledAt: now - 10 * day }),
      c("g", "+16025550102"),
      c("h", "+16025550106", { dnd: true }),
      c("i", "+16025550107", { lastOutcome: "wrong-number", lastCalledAt: now - 30 * day }),
    ],
    { skipDays: 1, now, outcomes: DEFAULT_OUTCOMES },
  );
  assert.deepEqual(q.queue.map((x) => x.key), ["c", "f", "a"]);
  assert.deepEqual({ noPhone: q.noPhone, recent: q.recent, blocked: q.blocked, dupes: q.dupes }, { noPhone: 1, recent: 1, blocked: 3, dupes: 1 });
});

test("buildQueue: skipDays 0 keeps recently called contacts", () => {
  const now = 1_000_000_000;
  const q = buildQueue([c("a", "+16025550101", { lastCalledAt: now - 1000 })], { skipDays: 0, now, outcomes: DEFAULT_OUTCOMES });
  assert.equal(q.queue.length, 1);
});

test("resumeIndex: first contact not done yet; past the end when all done", () => {
  const q = [c("a", "1"), c("b", "2"), c("c", "3")];
  assert.equal(resumeIndex(q, []), 0);
  assert.equal(resumeIndex(q, ["a"]), 1);
  assert.equal(resumeIndex(q, ["a", "c"]), 1);
  assert.equal(resumeIndex(q, ["a", "b", "c", "zzz"]), 3);
});

test("upsertPayload: splits the name, E.164 phone, address fields; no tags (GHL would replace them)", () => {
  assert.deepEqual(
    upsertPayload({ name: "Jane Q Doe", phone: "+16025550101", email: "jane@example.com", address: "1 Main St", city: "Mesa", state: "AZ", zip: "85203" }, "loc1"),
    {
      locationId: "loc1",
      firstName: "Jane",
      lastName: "Q Doe",
      phone: "+16025550101",
      email: "jane@example.com",
      address1: "1 Main St",
      city: "Mesa",
      state: "AZ",
      postalCode: "85203",
      source: "Highlander Dialer",
    },
  );
  const bare = upsertPayload({ name: "", phone: "+16025550101", email: null, address: null, city: null, state: null, zip: null }, "loc1");
  assert.deepEqual(bare, { locationId: "loc1", phone: "+16025550101", source: "Highlander Dialer" });
  assert.deepEqual(uploadTags(["Dialer-Hot", "dialer-upload"]), ["dialer-upload", "dialer-hot"]);
});

test("bumpActivity: one more call, latest outbound is the call, first outbound kept", () => {
  const at = 2_000;
  assert.deepEqual(bumpActivity(undefined, at), { calls: 1, texts: 0, firstOut: at, lastOut: { at, kind: "call" }, lastIn: null, firstIn: null });
  const prev = { calls: 3, texts: 2, firstOut: 500, lastOut: { at: 3_000, kind: "text" as const }, lastIn: null, firstIn: 400 };
  assert.deepEqual(bumpActivity(prev, at), { ...prev, calls: 4, lastOut: { at: 3_000, kind: "text" } });
});

test("rowsFromCsv: several phone columns: first good number is called, the rest ride along", () => {
  const head = ["First Name", "Last Name", "Phone 1", "Phone 1 Type", "Phone 2", "Mobile 3"];
  const rows = [head, ["A", "One", "", "Mobile", "6025550101", "(480) 555-0102"], ["B", "Two", "bad", "", "", ""], ["C", "Three", "6025550103", "", "6025550103", "6235550104"]];
  const map = matchColumns(head);
  const extra = matchPhoneColumns(head).filter((i) => i !== map.phone);
  assert.deepEqual(extra, [4, 5]);
  const r = rowsFromCsv(rows, map, extra);
  assert.equal(r.noPhone, 1);
  assert.equal(r.rows[0].phone, "+16025550101");
  assert.deepEqual(r.rows[0].phones, ["+14805550102"]);
  assert.deepEqual(r.rows[1].phones, ["+16235550104"]);
  assert.deepEqual(cleanListRows(r.rows)?.[0].phones, ["+14805550102"]);
});
