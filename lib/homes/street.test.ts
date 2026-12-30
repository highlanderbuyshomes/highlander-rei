import { describe, expect, it } from "vitest";
import { streetOnly } from "./listings";

describe("streetOnly", () => {
  it("drops the city and zip and tidies capitals", () => {
    expect(streetOnly("12031 W BELMONT Drive, Avondale, AZ 85323")).toBe("12031 W Belmont Drive");
    expect(streetOnly("2109 N 113th Ln")).toBe("2109 N 113th Ln");
  });
});
