import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

type Row = Record<string, unknown>;

const { db, sql, ghlState, opted, sent } = vi.hoisted(() => {
  const db = {
    calls: [] as Row[],
    replies: [] as Row[],
    buyers: [] as Row[],
    marks: [] as Row[],
    profiles: [] as Row[],
  };
  const sql = Object.assign(
    vi.fn(async (strings: TemplateStringsArray, ...values: unknown[]) => {
      const q = strings.join("?");
      if (q.includes("FROM hub_buyer_calls") && q.includes("outcome = 'missed'")) {
        const since = Number(values[0]);
        return db.calls.filter((c) => c.outcome === "missed" && Number(c.at) >= since).sort((a, b) => Number(b.at) - Number(a.at));
      }
      if (q.includes("FROM hub_buyer_replies") && q.includes("NOT r.outgoing")) {
        const since = Number(values[0]);
        return db.replies.filter((r) => !r.outgoing && Number(r.at) >= since && !String(r.activity_id).startsWith("telnyx:call:")).sort((a, b) => Number(b.at) - Number(a.at));
      }
      if (q.includes("FROM hub_buyer_replies") && q.includes("outgoing AND at >")) {
        const [buyerId, at] = values as [string, number];
        return db.replies.filter((r) => r.buyer_id === buyerId && r.outgoing && Number(r.at) > at).slice(0, 1);
      }
      if (q.includes("FROM hub_buyer_marks WHERE buyer_id = ANY")) {
        const ids = values[0] as string[];
        return db.marks.filter((m) => ids.includes(m.buyer_id as string));
      }
      if (q.includes("FROM hub_buyers WHERE id = ANY")) {
        const ids = values[0] as string[];
        return db.buyers.filter((b) => ids.includes(b.id as string));
      }
      if (q.includes("FROM hub_buyers") && !q.includes("WHERE")) return db.buyers;
      if (q.includes("FROM hub_buyer_replies WHERE buyer_id = ANY")) {
        const ids = values[0] as string[];
        return db.replies.filter((r) => ids.includes(r.buyer_id as string)).sort((a, b) => Number(a.at) - Number(b.at));
      }
      if (q.includes("FROM hub_buyer_calls WHERE buyer_id = ANY")) {
        const ids = values[0] as string[];
        return db.calls.filter((c) => ids.includes(c.buyer_id as string));
      }
      if (q.includes("FROM hub_ghl_buyers")) return [];
      if (q.includes("SELECT dnd FROM hub_buyers")) {
        const id = values[0];
        return db.buyers.filter((b) => b.id === id).map((b) => ({ dnd: b.dnd }));
      }
      if (q.includes("FROM hub_buyer_calls WHERE id")) {
        return db.calls.filter((c) => c.id === values[0]);
      }
      if (q.includes("FROM hub_buyer_replies WHERE activity_id")) {
        return db.replies.filter((r) => r.activity_id === values[0]);
      }
      if (q.includes("INSERT INTO hub_buyer_marks")) {
        const [buyer_id, , read_at] = values as [string, unknown, number];
        const handled = q.includes("handled");
        const cur = db.marks.find((m) => m.buyer_id === buyer_id);
        if (cur) {
          if (handled) cur.handled = true;
          cur.read_at = Math.max(Number(cur.read_at ?? 0), Number(read_at ?? 0));
        } else db.marks.push({ buyer_id, handled: handled || false, read_at, name: null });
        return [];
      }
      if (q.includes("INSERT INTO hub_buyer_profiles")) {
        db.profiles.push({ buyer_id: values[0], notes: values[1] });
        return [];
      }
      if (q.includes("UPDATE hub_buyers SET")) return [];
      return [];
    }),
    { unsafe: (s: string) => s },
  );
  const ghlState = {
    contactId: "c1" as string | null,
    contact: {
      id: "c1",
      firstName: "",
      lastName: "",
      email: null as string | null,
      phone: "+16025550100",
      tags: ["buyer", "facebook deal"] as string[],
      dnd: false,
      source: "Facebook Post Lead",
      dateAdded: "2026-12-30T12:00:00.000Z",
    },
  };
  return { db, sql, ghlState, opted: new Set<string>(), sent: [] as { from: string; to: string; text: string }[] };
});

function resetDb() {
  db.calls = [];
  db.replies = [];
  db.buyers = [];
  db.marks = [];
  db.profiles = [];
}

vi.mock("@/lib/hub/db", () => ({
  sql,
  ensureLineColumns: async () => {},
  kvGet: async () => null,
}));

vi.mock("@/lib/hub/ghl", () => ({
  ghlConfig: () => ({ token: "t", locationId: "loc" }),
  findContact: undefined,
  getContact: async () => ghlState.contact,
  updateContact: vi.fn(async (_id: string, patch: { firstName?: string; lastName?: string; email?: string }) => {
    Object.assign(ghlState.contact, patch);
  }),
  addContactNote: vi.fn(async () => ({ id: "n1", body: "", at: Date.now() })),
  logConversationSms: vi.fn(async () => ({ messageId: "m-out", conversationId: "conv1" })),
  contactDnd: (c: { dnd?: boolean | null }) => !!c.dnd,
  contactName: (c: { firstName?: string | null; lastName?: string | null }) => [c.firstName, c.lastName].filter(Boolean).join(" "),
  ghl: vi.fn(async () => ({ opportunities: [] })),
}));

vi.mock("@/lib/hub/ghl-pipeline", () => ({
  findContact: async () => ghlState.contactId,
}));

vi.mock("@/lib/hub/ghl-buyers", () => ({
  buyersPipeline: async () => ({ id: "p1", name: "Buyers", stages: [{ id: "s1", name: "New Lead" }] }),
  loadBuyerRecords: async () => ({
    buyers: [
      {
        id: "g:c1",
        contactId: "c1",
        name: "Unknown",
        phone: "+16025550100",
        email: null,
        notes: "Wants a 3 bed in Mesa",
        cities: ["Mesa"],
        minBeds: 3,
        minBaths: 2,
        minSqft: null,
        maxSqft: null,
        funding: "cash",
        priceRanges: [],
        tags: ["facebook deal"],
        source: "Facebook Post Lead",
        stageId: "s1",
        createdAt: Date.parse("2026-12-30T12:00:00.000Z"),
        oppName: "Unknown",
      },
    ],
  }),
}));

vi.mock("@/lib/hub/ghl-inbox", () => ({ ghlRowId: (id: string) => `ghl:${id}` }));

vi.mock("@/lib/hub/sms-optout", () => ({
  isOptedOut: async (phone: string) => opted.has(phone.replace(/\D/g, "").slice(-10)),
}));

vi.mock("@/lib/hub/text-lines", () => ({
  telnyxSms: vi.fn(async (from: string, to: string, text: string) => {
    sent.push({ from, to, text });
  }),
  textLines: async () => [{ via: "telnyx", number: "+14809192344", disabled: undefined }],
}));

vi.mock("@/lib/hub/telnyx-activity", () => ({
  telnyxRowId: (phone: string) => `telnyx:${phone.replace(/\D/g, "").slice(-10)}`,
  logOutboundTelnyx: vi.fn(async (input: { contactId: string | null; phone: string; text: string; activityId: string; at?: number }) => {
    const id = input.contactId ? `ghl:${input.contactId}` : `telnyx:${input.phone.replace(/\D/g, "").slice(-10)}`;
    db.replies.push({ activity_id: input.activityId, buyer_id: id, body: input.text, at: input.at ?? Date.now(), outgoing: true, line: "+14809192344", media: [] });
  }),
}));

vi.mock("./store", () => ({
  loadInquiries: async () => [{ kind: "text", phone: "+16025550100" }],
}));

import { getConversation, lineFilter, listInboundTexts, listMissedCalls, lookupLead, markHandled, sendBuyerSms, updateLead } from "./buyer-lead-ops";
import { telnyxSms } from "@/lib/hub/text-lines";
import { logConversationSms } from "@/lib/hub/ghl";

const SINCE = "2026-12-30T00:00:00.000Z";
const T1 = Date.parse("2026-12-31T10:00:00.000Z");
const T2 = Date.parse("2026-12-31T11:00:00.000Z");

beforeEach(() => {
  resetDb();
  opted.clear();
  sent.length = 0;
  ghlState.contactId = "c1";
  ghlState.contact = {
    id: "c1",
    firstName: "",
    lastName: "",
    email: null,
    phone: "+16025550100",
    tags: ["buyer", "facebook deal"],
    dnd: false,
    source: "Facebook Post Lead",
    dateAdded: "2026-12-30T12:00:00.000Z",
  };
  db.buyers.push({ id: "ghl:c1", name: "(602) 555-0100", phone: "+16025550100", email: null, dnd: false });
});

describe("lineFilter", () => {
  it("defaults to the Facebook buyer number", () => {
    expect(lineFilter(undefined)).toEqual({ line: "+14809192344", all: false });
    expect(lineFilter("all")).toEqual({ line: null, all: true });
    expect(lineFilter("(480) 919-2344")).toEqual({ line: "+14809192344", all: false });
  });
});

describe("list missed calls and inbound texts", () => {
  it("lists a missed call on the buyer line, including a historical note", async () => {
    db.calls.push({
      id: "telnyx:s1",
      buyer_id: "ghl:c1",
      contact_id: "c1",
      note: "📞 Missed call to Facebook Deals Number · (480) 919-2344",
      at: T1,
      line: null,
      outcome: "missed",
    });
    db.calls.push({
      id: "telnyx:s2",
      buyer_id: "ghl:c1",
      contact_id: "c1",
      note: "📞 Missed call to Sellers · (480) 791-2957",
      at: T2,
      line: "+14807912957",
      outcome: "missed",
    });
    const r = await listMissedCalls({ since: SINCE });
    expect("error" in r).toBe(false);
    if ("error" in r) return;
    expect(r.calls).toHaveLength(1);
    expect(r.calls[0]).toMatchObject({ phone: "+16025550100", line: "+14809192344", contactId: "c1", handled: false });
  });

  it("lists inbound texts for the receiving line and skips call rows", async () => {
    db.replies.push(
      { activity_id: "telnyx:m1", buyer_id: "ghl:c1", body: "Is this still available?", at: T1, outgoing: false, line: "+14809192344", media: [] },
      { activity_id: "telnyx:m2", buyer_id: "ghl:c1", body: "Seller note", at: T2, outgoing: false, line: "+14807912957", media: [] },
      { activity_id: "telnyx:call:s1", buyer_id: "ghl:c1", body: "📞 Missed call", at: T1, outgoing: false, line: "+14809192344", media: [] },
    );
    const r = await listInboundTexts({ since: SINCE, line: "+14809192344" });
    expect("error" in r).toBe(false);
    if ("error" in r) return;
    expect(r.texts.map((t) => t.body)).toEqual(["Is this still available?"]);
    expect(r.texts[0].line).toBe("+14809192344");
  });

  it("keeps a historical inbound text with no line when it is a Facebook buyer", async () => {
    db.replies.push({ activity_id: "telnyx:old", buyer_id: "ghl:c1", body: "Price?", at: T1, outgoing: false, line: null, media: [] });
    const r = await listInboundTexts({ since: SINCE });
    expect("error" in r).toBe(false);
    if ("error" in r) return;
    expect(r.texts).toHaveLength(1);
    expect(r.texts[0].lineKnown).toBe(false);
  });

  it("requires since", async () => {
    expect(await listMissedCalls({})).toEqual({ error: "since is required as an ISO timestamp" });
  });
});

describe("conversation, lookup, writes", () => {
  it("returns texts and calls oldest first", async () => {
    db.replies.push(
      { activity_id: "telnyx:m1", buyer_id: "ghl:c1", body: "Hi", at: T1, outgoing: false, line: "+14809192344", media: [], status: "telnyx" },
      { activity_id: "telnyx:call:s1", buyer_id: "ghl:c1", body: "📞 Missed call to Facebook Deals Number · (480) 919-2344", at: T2, outgoing: false, line: "+14809192344", media: [], status: "telnyx" },
    );
    db.calls.push({ id: "telnyx:s1", buyer_id: "ghl:c1", contact_id: "c1", outcome: "missed", note: "📞 Missed call to Facebook Deals Number · (480) 919-2344", at: T2, line: "+14809192344" });
    const r = await getConversation({ phone: "6025550100" });
    expect("error" in r).toBe(false);
    if ("error" in r) return;
    expect(r.items.map((i) => i.kind)).toEqual(["sms", "call"]);
    expect(r.items[1].line).toBe("+14809192344");
  });

  it("flags an auto-created Facebook lead who still needs a last name", async () => {
    const r = await lookupLead({ phone: "+16025550100" });
    expect("error" in r).toBe(false);
    if ("error" in r) return;
    expect(r.autoCreatedLead).toBe(true);
    expect(r.needsLastName).toBe(true);
    expect(r.hasRealLastName).toBe(false);
    expect(r.createdHow).toMatch(/Facebook Post Lead/);
    expect(r.notes).toContain("Mesa");
    expect(r.smsOptOut).toBe(false);
  });

  it("updates last name in GHL", async () => {
    const r = await updateLead({ contact_id: "c1", last_name: "Nguyen", first_name: "Ana", notes: "3 bed Mesa" });
    expect("error" in r).toBe(false);
    if ("error" in r) return;
    expect(r.lastName).toBe("Nguyen");
    expect(ghlState.contact.lastName).toBe("Nguyen");
  });

  it("sends from the buyer Telnyx line and logs GHL", async () => {
    const r = await sendBuyerSms({ to: "6025550100", text: "Hi Ana, this is Steven with eXp." });
    expect("error" in r).toBe(false);
    if ("error" in r) return;
    expect(sent).toEqual([{ from: "+14809192344", to: "+16025550100", text: "Hi Ana, this is Steven with eXp." }]);
    expect(telnyxSms).toHaveBeenCalled();
    expect(logConversationSms).toHaveBeenCalled();
    expect(r.from).toBe("+14809192344");
  });

  it("refuses STOP opt-out and GHL DND", async () => {
    opted.add("6025550100");
    expect(await sendBuyerSms({ to: "+16025550100", text: "Hello" })).toMatchObject({ error: expect.stringContaining("STOP") });
    opted.clear();
    ghlState.contact.dnd = true;
    expect(await sendBuyerSms({ to: "+16025550100", text: "Hello" })).toMatchObject({ error: expect.stringContaining("Do Not Disturb") });
    expect(sent).toHaveLength(0);
  });

  it("refuses a sender that isn't a Highlander Telnyx line", async () => {
    expect(await sendBuyerSms({ to: "+16025550100", text: "Hello", from: "+15555550100" })).toMatchObject({ error: expect.stringContaining("Can't send from") });
  });

  it("marks a thread handled", async () => {
    const r = await markHandled({ phone: "+16025550100" });
    expect("error" in r).toBe(false);
    if ("error" in r) return;
    expect(r.handled).toBe(true);
    expect(db.marks.some((m) => m.buyer_id === "ghl:c1" && m.handled)).toBe(true);
  });
});
