import { describe, expect, it } from "vitest";
import { parseSubscription } from "./push-subscription";

describe("parseSubscription", () => {
  const good = { endpoint: "https://web.push.apple.com/abc", keys: { p256dh: "BPk", auth: "xyz" } };

  it("accepts a browser PushSubscription JSON", () => {
    expect(parseSubscription(good)).toEqual({ endpoint: good.endpoint, p256dh: "BPk", auth: "xyz" });
  });

  it("rejects non-https endpoints and missing keys", () => {
    expect(parseSubscription({ ...good, endpoint: "http://x" })).toBeNull();
    expect(parseSubscription({ endpoint: good.endpoint, keys: { p256dh: "BPk" } })).toBeNull();
    expect(parseSubscription(null)).toBeNull();
    expect(parseSubscription("nope")).toBeNull();
  });

  it("rejects absurdly long values", () => {
    expect(parseSubscription({ ...good, endpoint: `https://x/${"a".repeat(3000)}` })).toBeNull();
  });
});
