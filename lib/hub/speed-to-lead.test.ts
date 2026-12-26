import { expect, test } from "vitest";
import {
  DAY,
  contactRate,
  inWindow,
  inboundLeads,
  isAwaiting,
  isHot,
  isInbound,
  median,
  mergeActivity,
  messageKind,
  newLeads,
  queues,
  speedToLead,
  summarize,
  touchCount,
  type DashLead,
} from "./speed-to-lead";

const NOW = 1_000 * DAY;
const MIN = 60_000;
let n = 0;
const lead = (o: Partial<DashLead> = {}): DashLead => ({
  id: `o${++n}`,
  contactId: `c${n}`,
  board: "sellers",
  name: "Pat",
  sub: null,
  stage: "New Lead",
  firstStage: true,
  open: true,
  source: "Website",
  reps: [],
  hot: false,
  createdAt: NOW - DAY,
  lastIn: null,
  lastOut: null,
  firstOut: null,
  touches: null,
  ...o,
});

test("empty data: zeros and nulls, no throws", () => {
  expect(newLeads([], 10, NOW)).toEqual([]);
  expect(inboundLeads([], 10, NOW)).toEqual([]);
  expect(contactRate([], 10, NOW)).toEqual({ rate: null, contacted: 0, of: 0 });
  expect(speedToLead([], NOW)).toBeNull();
  expect(median([])).toBeNull();
  expect(summarize([])).toBeNull();
  expect(queues([], { days: 10, now: NOW, rep: "all" })).toEqual({ awaiting: [], new: [], hot: [] });
});

test("window boundaries: exactly N days ago is out, just inside is in, the future is out", () => {
  expect(inWindow(NOW - 10 * DAY, 10, NOW)).toBe(false);
  expect(inWindow(NOW - 10 * DAY + 1, 10, NOW)).toBe(true);
  expect(inWindow(NOW, 10, NOW)).toBe(true);
  expect(inWindow(NOW + 1, 10, NOW)).toBe(false);
  const leads = [lead({ createdAt: NOW - 10 * DAY }), lead({ createdAt: NOW - 9 * DAY }), lead({ createdAt: NOW - 30 * DAY + 1, open: false })];
  expect(newLeads(leads, 10, NOW)).toHaveLength(1);
  expect(newLeads(leads, 30, NOW)).toHaveLength(3);
});

test("inbound: any source except list imports", () => {
  expect(isInbound({ source: "Facebook IG Meta Leads" })).toBe(true);
  expect(isInbound({ source: null })).toBe(true);
  for (const s of ["CSV Import", "bulk upload", "MS Nationwide 2", "Skip Traced list", "PropStream"]) expect(isInbound({ source: s })).toBe(false);
  expect(inboundLeads([lead({ source: "CSV import" }), lead()], 10, NOW)).toHaveLength(1);
});

test("hot: hot / hot lead tag in any case, or starred", () => {
  expect(isHot(["HOT"])).toBe(true);
  expect(isHot([" Hot Lead "])).toBe(true);
  expect(isHot(["hotel", "not hot"])).toBe(false);
  for (const t of ["hot leads", "Hot-Lead", "hot_lead", "🔥", "🔥 hot"]) expect(isHot([t])).toBe(true);
  expect(isHot(["", "hotter", "hot seller"])).toBe(false);
  expect(isHot([], true)).toBe(true);
});

test("contact rate: two-way conversation or past the first stage, over inbound leads only", () => {
  const leads = [
    lead({ lastIn: { at: NOW - 1, kind: "text" }, lastOut: { at: NOW - 2, kind: "call" } }), // two-way
    lead({ firstStage: false }), // moved on
    lead({ lastOut: { at: NOW - 2, kind: "text" } }), // only us
    lead({ lastIn: { at: NOW - 1, kind: "text" } }), // only them
    lead({ source: "CSV import", firstStage: false }), // not inbound
  ];
  expect(contactRate(leads, 10, NOW)).toEqual({ rate: 50, contacted: 2, of: 4 });
});

test("speed to lead: median of created → first outbound, inbound leads of the last 7 days", () => {
  const leads = [
    lead({ createdAt: NOW - DAY, firstOut: NOW - DAY + 2 * MIN }),
    lead({ createdAt: NOW - DAY, firstOut: NOW - DAY + 4 * MIN }),
    lead({ createdAt: NOW - DAY, firstOut: NOW - DAY + 30 * MIN }),
    lead({ createdAt: NOW - DAY, firstOut: NOW - DAY + 90 * MIN }),
    lead({ createdAt: NOW - DAY }), // not reached yet: skipped
    lead({ createdAt: NOW - DAY, firstOut: NOW - 2 * DAY }), // touched before the card existed: skipped
    lead({ createdAt: NOW - 7 * DAY, firstOut: NOW - 7 * DAY + MIN }), // outside 7 days
    lead({ createdAt: NOW - DAY, firstOut: NOW - DAY + MIN, source: "bulk import" }), // not inbound
  ];
  expect(speedToLead(leads, NOW)).toBe(17 * MIN);
  expect(median([3, 1, 2])).toBe(2);
});

test("awaiting: their last message newer than ours, open, not marked done since", () => {
  const t = (at: number) => ({ at, kind: "text" as const });
  expect(isAwaiting(lead({ lastIn: t(10), lastOut: t(5) }))).toBe(true);
  expect(isAwaiting(lead({ lastIn: t(10) }))).toBe(true);
  expect(isAwaiting(lead({ lastIn: t(10), lastOut: t(10) }))).toBe(false);
  expect(isAwaiting(lead({ lastIn: t(10), lastOut: t(5), open: false }))).toBe(false);
  expect(isAwaiting(lead())).toBe(false);
  const l = lead({ lastIn: t(10), lastOut: t(5) });
  expect(isAwaiting(l, { [l.contactId]: 10 })).toBe(false);
  // They wrote again after the ✓: back on the list.
  expect(isAwaiting(l, { [l.contactId]: 9 })).toBe(true);
});

test("touches: calls + texts; summarize counts our outbound only and finds firsts/lasts", () => {
  expect(touchCount(lead())).toBe(0);
  expect(touchCount(lead({ touches: { call: 4, text: 7 } }))).toBe(11);
  const at = (m: number) => new Date(m * MIN).toISOString();
  const a = summarize([
    { direction: "outbound", messageType: "TYPE_SMS", dateAdded: at(3) },
    { direction: "outbound", messageType: "TYPE_CALL", dateAdded: at(1) },
    { direction: "inbound", messageType: "TYPE_SMS", dateAdded: at(5) },
    { direction: "inbound", messageType: "TYPE_CALL", dateAdded: at(7) },
    { direction: "outbound", messageType: "TYPE_EMAIL", dateAdded: at(9) },
    { direction: "outbound", messageType: "TYPE_SMS" },
  ])!;
  expect(a).toEqual({ calls: 1, texts: 1, firstOut: MIN, lastOut: { at: 3 * MIN, kind: "text" }, lastIn: { at: 7 * MIN, kind: "call" }, firstIn: 5 * MIN });
  expect(messageKind("TYPE_VOICEMAIL")).toBe("call");
  expect(messageKind("TYPE_EMAIL")).toBeNull();
});

test("mergeActivity keeps earliest firsts, latest lasts, and never lowers counts", () => {
  const prev = { calls: 5, texts: 1, firstOut: 10, firstIn: null, lastOut: { at: 20, kind: "call" as const }, lastIn: { at: 30, kind: "text" as const } };
  const next = { calls: 3, texts: 4, firstOut: 15, firstIn: 12, lastOut: { at: 40, kind: "text" as const }, lastIn: { at: 25, kind: "call" as const } };
  expect(mergeActivity(prev, next)).toEqual({ calls: 5, texts: 4, firstOut: 10, firstIn: 12, lastOut: { at: 40, kind: "text" }, lastIn: { at: 30, kind: "text" } });
  expect(mergeActivity(undefined, next)).toBe(next);
});

test("queues: rep filter, one row per contact, order, hot needs open, new ignores status", () => {
  const t = (at: number) => ({ at, kind: "text" as const });
  const a1 = lead({ contactId: "x", reps: ["u1"], lastIn: t(NOW - 100) });
  const a1dup = lead({ contactId: "x", board: "buyers", reps: ["u1"], lastIn: t(NOW - 100) });
  const a2 = lead({ reps: ["u2"], lastIn: t(NOW - 50), hot: true });
  const closedNew = lead({ open: false, createdAt: NOW - 2 * DAY });
  const closedHot = lead({ open: false, hot: true });
  const all = queues([a1, a1dup, a2, closedNew, closedHot], { days: 10, now: NOW, rep: "all" });
  expect(all.awaiting.map((l) => l.id)).toEqual([a2.id, a1.id]);
  expect(all.hot.map((l) => l.id)).toEqual([a2.id]);
  expect(all.new.map((l) => l.id)).toContain(closedNew.id);
  expect(all.new.filter((l) => l.contactId === "x")).toHaveLength(1);
  const mine = queues([a1, a2], { days: 10, now: NOW, rep: "u1" });
  expect(mine.awaiting.map((l) => l.id)).toEqual([a1.id]);
});
