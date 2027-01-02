import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const claimOnce = vi.fn<(...a: unknown[]) => Promise<boolean>>(async () => true);
let savedPrefs: unknown = null;
vi.mock("./db", () => ({ claimOnce: (...a: unknown[]) => claimOnce(...a), kvGet: async () => savedPrefs }));
const forwardText = vi.fn<(...a: unknown[]) => Promise<void>>(async () => {});
const notifyAdmins = vi.fn<(...a: unknown[]) => Promise<{ sent: number; removed: number }>>(async () => ({ sent: 1, removed: 0 }));
vi.mock("./text-forward", () => ({
  forwardText: (...a: unknown[]) => forwardText(...a),
  inboxPath: (board: string, c: string | null) => `/admin/inbox/${board}${c ? `?c=${c}` : ""}`,
}));
vi.mock("./push", () => ({ notifyAdmins: (...a: unknown[]) => notifyAdmins(...a) }));
vi.mock("./telnyx-activity", () => ({ lineInfo: async () => ({ name: "Facebook Deals Number", board: "buyers" }) }));

const telnyxSms = vi.fn<(...a: unknown[]) => Promise<void>>(async () => {});
const ownerCell = vi.fn<() => Promise<string | null>>(async () => "+16025550000");
const homeByMls = vi.fn<(mls: string) => Promise<unknown>>(async () => ({ address: "123 Main St", city: "Mesa", price: 350000 }));
vi.mock("./owner-cell", () => ({ ownerCell: () => ownerCell(), ownerUser: async () => ({ id: "u1", cell: await ownerCell() }) }));
vi.mock("./text-lines", () => ({ telnyxSms: (...a: unknown[]) => telnyxSms(...a) }));
vi.mock("@/lib/fb-deals/model", () => ({ FB_DEALS_NUMBER: "+14809192344" }));
vi.mock("@/lib/homes/listings", () => ({ homeByMls: (mls: string) => homeByMls(mls) }));
vi.mock("@/lib/homes/store", () => ({ homeAlertSettings: async () => ({ textFrom: "+14805550100" }) }));

import { alertHeart, alertMissedCall, alertMove, alertNewLead, alertText } from "./alerts";

const text = { from: "+16025551234", to: "+14809192344", text: "Is it available?", media: [], contactId: "c1", name: "Jane Doe" as string | null };

beforeEach(() => vi.clearAllMocks());

describe("alertText", () => {
  it("forwards once and pushes with name, text, thread link, contact tag", async () => {
    await alertText(text);
    expect(forwardText).toHaveBeenCalledTimes(1);
    expect(notifyAdmins).toHaveBeenCalledWith({
      title: "Text · Jane Doe",
      body: "Is it available?",
      url: "/admin/inbox/buyers?c=c1",
      tag: "c1",
    }, "text");
  });

  it("uses the number when there's no name, a picture label when there's no text, and the number as tag", async () => {
    await alertText({ ...text, name: null, text: "", media: ["https://x/1.jpg"], contactId: null });
    expect(notifyAdmins).toHaveBeenCalledWith({
      title: "Text · (602) 555-1234",
      body: "📷 Picture",
      url: "/admin/inbox/buyers",
      tag: "+16025551234",
    }, "text");
  });

  it("still pushes when forwarding blows up", async () => {
    forwardText.mockRejectedValueOnce(new Error("telnyx down"));
    await expect(alertText(text)).resolves.toBeUndefined();
    expect(notifyAdmins).toHaveBeenCalledTimes(1);
  });

  it("still forwards and resolves when push blows up", async () => {
    notifyAdmins.mockRejectedValueOnce(new Error("push down"));
    await expect(alertText(text)).resolves.toBeUndefined();
    expect(forwardText).toHaveBeenCalledTimes(1);
  });
});

describe("alertText retries", () => {
  it("alerts once when Telnyx sends the same message twice", async () => {
    claimOnce.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    await alertText({ ...text, messageId: "m1" });
    await alertText({ ...text, messageId: "m1" });
    expect(claimOnce).toHaveBeenCalledWith("telnyx_alert:m1");
    expect(forwardText).toHaveBeenCalledTimes(1);
    expect(notifyAdmins).toHaveBeenCalledTimes(1);
  });
});

describe("alertMissedCall", () => {
  it("pushes the caller and the line name", async () => {
    await alertMissedCall({ from: "+16025551234", line: "+14809192344", contactId: "c1" });
    expect(notifyAdmins).toHaveBeenCalledWith({
      title: "Missed call · (602) 555-1234",
      body: "Facebook Deals Number",
      url: "/admin/inbox/buyers?c=c1",
      tag: "c1",
    }, "call");
  });
});

describe("alertNewLead", () => {
  it("pushes name, source and detail, opening Leads", async () => {
    await alertNewLead({ name: "Sam Seller", source: "Website · Contact Us", detail: "seller" });
    expect(notifyAdmins).toHaveBeenCalledWith(expect.objectContaining({ title: "New lead · Sam Seller", body: "Website · Contact Us · seller", url: "/admin/leads" }), "lead");
  });

  it("leaves out an empty detail", async () => {
    await alertNewLead({ name: "Sam", source: "Website signup" });
    expect(notifyAdmins).toHaveBeenCalledWith(expect.objectContaining({ body: "Website signup" }), "lead");
  });
});

describe("alertHeart", () => {
  const heart = { buyerId: "g:c1", buyerName: "Jane Doe", by: null, mls: "6812345" };

  it("doesn't text the owner's cell when they turned heart alerts off", async () => {
    savedPrefs = { push: { heart: false } };
    await alertHeart(heart);
    savedPrefs = null;
    expect(telnyxSms).not.toHaveBeenCalled();
  });

  it("pushes and texts the owner's cell with who, the home and the Home alerts link", async () => {
    await alertHeart(heart);
    expect(claimOnce).toHaveBeenCalledWith("home_heart_alert:g:c1:owner:6812345");
    expect(notifyAdmins).toHaveBeenCalledWith({ title: "♥ Jane Doe liked a home", body: "123 Main St, Mesa · $350,000", url: "/admin/marketing/homes", tag: "heart:g:c1:6812345" }, "heart");
    expect(telnyxSms).toHaveBeenCalledWith("+14805550100", "+16025550000", expect.stringContaining("♥ Jane Doe liked a home\n123 Main St, Mesa · $350,000\nhttps://"));
  });

  it("names a guest on the buyer's link and falls back to the MLS number", async () => {
    homeByMls.mockResolvedValueOnce(null);
    await alertHeart({ ...heart, by: { id: "m1", name: "Bob" } });
    expect(claimOnce).toHaveBeenCalledWith("home_heart_alert:g:c1:m1:6812345");
    expect(notifyAdmins).toHaveBeenCalledWith(expect.objectContaining({ title: "♥ Bob (on Jane Doe's link) liked a home", body: "MLS #6812345" }), "heart");
  });

  it("alerts once per person per home", async () => {
    claimOnce.mockResolvedValueOnce(false);
    await alertHeart(heart);
    expect(notifyAdmins).not.toHaveBeenCalled();
    expect(telnyxSms).not.toHaveBeenCalled();
  });

  it("retries the text from the main line, skips it without an owner cell, and never throws", async () => {
    telnyxSms.mockRejectedValueOnce(new Error("nope"));
    await alertHeart(heart);
    expect(telnyxSms).toHaveBeenLastCalledWith("+14809192344", "+16025550000", expect.any(String));
    vi.clearAllMocks();
    ownerCell.mockResolvedValueOnce(null);
    notifyAdmins.mockRejectedValueOnce(new Error("push down"));
    await expect(alertHeart(heart)).resolves.toBeUndefined();
    expect(telnyxSms).not.toHaveBeenCalled();
  });
});

describe("alertMove", () => {
  it("pushes a stage change on one board, with who moved it", async () => {
    await alertMove({ contactId: "c1", name: "Jane Doe", board: "buyers", stage: "Offer Sent", by: "Steven" });
    expect(notifyAdmins).toHaveBeenCalledWith(
      { title: "Moved · Jane Doe", body: "Buyers → Offer Sent · by Steven", url: "/admin/inbox/buyers?c=c1", tag: "move:c1" },
      "move",
    );
  });

  it("names both boards when a lead moves to another board", async () => {
    await alertMove({ contactId: "c1", name: "", board: "investors", fromBoard: "buyers", stage: "New Lead", by: "Steven" });
    expect(notifyAdmins).toHaveBeenCalledWith(expect.objectContaining({ title: "Moved · A lead", body: "Buyers → Investors · New Lead · by Steven", url: "/admin/inbox/investors?c=c1" }), "move");
  });
});
