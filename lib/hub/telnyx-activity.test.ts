import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./db", () => ({ sql: vi.fn(), kvGet: vi.fn(async () => null), ensureLineColumns: vi.fn(async () => {}) }));

import { boardForRole, lineInfo } from "./telnyx-activity";
import { spokenNumber } from "./telnyx-calls";

describe("Telnyx calls and texts", () => {
  it("files a caller under the board for the number they reached", () => {
    expect(boardForRole("sellers")).toBe("sellers");
    expect(boardForRole("buyers")).toBe("buyers");
    expect(boardForRole("investors")).toBe("investors");
    expect(boardForRole("blast")).toBe("sellers");
    expect(boardForRole(null)).toBe("sellers");
  });

  it("names an unnamed line by its number", async () => {
    expect(await lineInfo("+14807912957")).toEqual({ name: "(480) 791-2957", board: "sellers" });
    expect(await lineInfo(null)).toEqual({ name: "Telnyx", board: "sellers" });
  });

  it("reads a number digit by digit", () => {
    expect(spokenNumber("+14809192344")).toBe("4 8 0, 9 1 9, 2 3 4 4");
  });
});
