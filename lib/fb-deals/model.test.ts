import { describe, expect, it } from "vitest";
import { defaultCaption, defaultHeadline, placeLine, streetOnly, whereLabel } from "./model";
import { photosFrom } from "./photos";

const deal = { city: "Phoenix", area: "W Cheery Lynn Rd", beds: 3, baths: 1.75, sqft: 1268, price: 285000, arv: 372000, reasons: ["DOM 60+", "As-is", "Extra"], address: "1907 W Cheery Lynn Rd", hideAddress: true };

describe("fb deal copy", () => {
  it("drops the house number", () => {
    expect(streetOnly("1907 W Cheery Lynn Rd, Phoenix")).toBe("W Cheery Lynn Rd");
    expect(streetOnly("Main St")).toBe("Main St");
  });
  it("hides or shows the street on the graphic", () => {
    expect(placeLine(deal)).toBe("Phoenix, AZ · W Cheery Lynn Rd");
    expect(placeLine({ ...deal, hideAddress: false })).toBe("Phoenix, AZ · 1907 W Cheery Lynn Rd");
  });
  it("writes a caption with numbers, no street number and no hashtags", () => {
    const c = defaultCaption(deal);
    expect(c).toContain("Asking $285k · ARV ~$372k");
    expect(c).not.toContain("DOM 60+");
    expect(defaultCaption({ ...deal, baths: 0, beds: 0 })).not.toMatch(/0 bath|0 bed/);
    expect(c).not.toContain("1907");
    expect(c).not.toContain("#");
    expect(c).not.toMatch(/\n\n\n/);
  });
  it("headline and where", () => {
    expect(defaultHeadline(deal)).toBe("3-Bed Value Play in Phoenix");
    expect(defaultHeadline({ city: "Mesa", beds: null })).toBe("Value Play in Mesa");
    expect(whereLabel({ page: true, groups: true, marketplace: false })).toBe("Page + investor groups");
    expect(whereLabel({ page: false, groups: false, marketplace: false })).toBe("Nowhere picked");
  });
});

describe("photosFrom", () => {
  it("keeps https photos in order and skips the rest", () => {
    const rec = { Media: [{ MediaURL: "https://x/2.jpg", Order: 2 }, { MediaURL: "https://x/1.jpg", Order: 1, MediaCategory: "Photo" }, { MediaURL: "http://x/insecure.jpg" }, { MediaURL: "https://x/tour.mp4", MediaType: "video/mp4" }, { MediaURL: "https://x/plan.pdf", MediaCategory: "Document" }] };
    expect(photosFrom(rec)).toEqual(["https://x/1.jpg", "https://x/2.jpg"]);
    expect(photosFrom(null)).toEqual([]);
    expect(photosFrom({ Media: "nope" })).toEqual([]);
  });
});

import { fillPermission, readAgentReply, PERMISSION_TEMPLATES, cleared } from "./model";
import { statusAfter } from "./permission";

describe("listing agent permission", () => {
  it("reads yes", () => {
    for (const t of ["Yes", "sure go ahead", "No problem!", "That's fine with me", "ok", "I don't mind at all", "👍", "Yeah feel free"]) expect(readAgentReply(t), t).toBe("yes");
  });
  it("reads no", () => {
    for (const t of ["No", "Please don't", "Seller doesn't want it advertised", "I'd rather you didn't", "nope", "Can't, sorry"]) expect(readAgentReply(t), t).toBe("no");
  });
  it("leaves questions and mixed replies for you", () => {
    for (const t of ["Who are your buyers?", "Call me", "Yes but not on marketplace", "ok?", ""]) expect(readAgentReply(t), t).toBe("unclear");
  });
  it("fills the templates with the agent's first name and the street", () => {
    const t = fillPermission(PERMISSION_TEMPLATES[0].text, { agentName: "Jane Smith", me: "Steven", address: "1907 W Cheery Lynn Rd, Phoenix", city: "Phoenix" });
    expect(t).toMatch(/^Hi Jane, it's Steven with eXp Realty\. I came across 1907 W Cheery Lynn Rd /);
    expect(t).not.toMatch(/[{}]/);
  });
  it("gates Grok on the agent's yes", () => {
    expect(statusAfter("yes", false)).toBe("agent_ok");
    expect(statusAfter("yes", true)).toBe("queued");
    expect(statusAfter("no", true)).toBe("declined");
    expect(statusAfter("unclear", true)).toBeNull();
    expect(cleared("asking")).toBe(false);
    expect(cleared("agent_ok")).toBe(true);
  });
});

import { dealForText, toFbNumber } from "./model";

describe("buyer texts to the Facebook deals number", () => {
  const now = Date.parse("2026-12-27T12:00:00Z");
  const d = (id: string, city: string, address: string, status: "posted" | "queued" | "draft", postedAt: string | null = null) => ({ id, city, address, area: "", status, postedAt, updatedAt: postedAt ?? "2026-12-01T00:00:00Z" });
  const deals = [d("a", "Avondale", "123 W Main St, Avondale, AZ", "posted", "2026-12-20T00:00:00Z"), d("b", "Phoenix", "512 W Adams St, Phoenix, AZ", "posted", "2026-12-26T00:00:00Z"), d("c", "Mesa", "9 E Elm Ave, Mesa, AZ", "draft")];

  it("knows the number in any format", () => {
    expect(toFbNumber("+14809192344")).toBe(true);
    expect(toFbNumber("(480) 919-2344")).toBe(true);
    expect(toFbNumber("+14807912957")).toBe(false);
    expect(toFbNumber(null)).toBe(false);
  });

  it("matches the deal the buyer names", () => {
    expect(dealForText("Is the Avondale house still available?", deals, now)?.id).toBe("a");
    expect(dealForText("info on adams st please", deals, now)?.id).toBe("b");
  });

  it("ignores deals that aren't out yet", () => {
    expect(dealForText("Mesa one still open?", deals, now)?.id).toBe("b");
  });

  it("falls back to the newest post, and only a recent one", () => {
    expect(dealForText("Interested!", deals, now)?.id).toBe("b");
    expect(dealForText("Interested!", deals, Date.parse("2027-02-01T00:00:00Z"))).toBeNull();
  });
});

import { courtesyLine, postCaption } from "./model";

describe("listing courtesy", () => {
  const base = { caption: "🏡 PHOENIX OPPORTUNITY\n\nText me.", permission: null };
  it("ends every caption with the agent and brokerage", () => {
    const c = postCaption({ ...base, listingAgent: { name: "Jane Doe", office: "HomeSmart" } });
    expect(c.endsWith("\n\nListing courtesy of Jane Doe with HomeSmart")).toBe(true);
  });
  it("replaces an old or edited courtesy line instead of adding a second", () => {
    const c = postCaption({ caption: "Hi\n\nlisting courtesy of Old Name with Old Co\n\nText me.", permission: null, listingAgent: { name: "Jane Doe", office: "HomeSmart" } });
    expect(c.match(/listing courtesy of/gi)).toHaveLength(1);
    expect(c).not.toContain("Old Name");
    expect(c).not.toMatch(/\n\n\n/);
  });
  it("falls back to the agent texted, and leaves the caption alone with no agent at all", () => {
    const permission = { agentName: "Sam Lee" } as never;
    expect(courtesyLine({ listingAgent: null, permission })).toBe("Listing courtesy of Sam Lee");
    expect(courtesyLine({ listingAgent: { name: "Jane Doe", office: "" }, permission: null })).toBe("Listing courtesy of Jane Doe");
    expect(postCaption({ ...base, listingAgent: null })).toBe(base.caption);
  });
});
