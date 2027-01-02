import { describe, expect, it } from "vitest";
import { forwardBody, isOwner, shouldForward } from "./text-forward-format";

const OWNER = "+16025550199";
const LINES = ["+14809192344", "+14807912957"];

describe("shouldForward", () => {
  it("forwards a normal text", () => {
    expect(shouldForward({ from: "+16025551234", text: "Is it available?", owner: OWNER, lines: LINES })).toBe(true);
  });

  it("skips when no forwarding cell is set", () => {
    expect(shouldForward({ from: "+16025551234", text: "hi", owner: null, lines: LINES })).toBe(false);
  });

  it("skips texts from the owner's own cell, however it is written", () => {
    expect(shouldForward({ from: "(602) 555-0199", text: "hi", owner: OWNER, lines: LINES })).toBe(false);
    expect(shouldForward({ from: "+16025550199", text: "hi", owner: OWNER, lines: LINES })).toBe(false);
  });

  it("skips texts from another Highlander line", () => {
    expect(shouldForward({ from: "(480) 791-2957", text: "test", owner: OWNER, lines: LINES })).toBe(false);
  });

  it("skips when the owner turned off forwarding", () => {
    expect(shouldForward({ from: "+16025551234", text: "hi", owner: OWNER, lines: LINES, enabled: false })).toBe(false);
  });

  it("skips STOP and START", () => {
    expect(shouldForward({ from: "+16025551234", text: "STOP", owner: OWNER, lines: LINES })).toBe(false);
    expect(shouldForward({ from: "+16025551234", text: "start", owner: OWNER, lines: LINES })).toBe(false);
  });
});

describe("isOwner", () => {
  it("matches the owner's cell in any format, and nothing without a cell", () => {
    expect(isOwner("(602) 555-0199", OWNER)).toBe(true);
    expect(isOwner("+16025551234", OWNER)).toBe(false);
    expect(isOwner("+16025550199", null)).toBe(false);
  });
});

describe("forwardBody", () => {
  const base = {
    line: "+14809192344",
    lineName: "Facebook Deals Number",
    from: "+16025551234",
    name: "Jane Doe" as string | null,
    text: "Is it available?",
    media: ["https://x/1.jpg"],
    url: "https://highlanderrei.com/admin/inbox/buyers?c=abc",
  };

  it("lays out line, sender, text, pictures, link", () => {
    expect(forwardBody(base)).toBe(
      [
        "Highlander Facebook Deals Number (480) 919-2344",
        "From (602) 555-1234 · Jane Doe",
        "Is it available?",
        "📷 https://x/1.jpg",
        "Reply in Highlander: https://highlanderrei.com/admin/inbox/buyers?c=abc",
      ].join("\n"),
    );
  });

  it("drops the name and a line name that is just the number", () => {
    const out = forwardBody({ ...base, name: null, lineName: "(480) 919-2344" }).split("\n");
    expect(out[0]).toBe("Highlander (480) 919-2344");
    expect(out[1]).toBe("From (602) 555-1234");
  });

  it("has no blank row for a picture-only text", () => {
    const out = forwardBody({ ...base, text: "" }).split("\n");
    expect(out).not.toContain("");
    expect(out[2]).toBe("📷 https://x/1.jpg");
  });

  it("caps long texts at 1,200 chars and keeps the link last", () => {
    const out = forwardBody({ ...base, text: "a".repeat(5000) });
    expect(out.length).toBeLessThanOrEqual(1200);
    const rows = out.split("\n");
    expect(rows[rows.length - 1]).toBe(`Reply in Highlander: ${base.url}`);
    expect(rows[2].endsWith("…")).toBe(true);
  });
});
