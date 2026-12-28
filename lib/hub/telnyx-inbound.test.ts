import { generateKeyPairSync, sign } from "node:crypto";
import { describe, expect, it } from "vitest";
import { inboundText, replyNote, verifyTelnyx } from "./telnyx-inbound";

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const rawPub = publicKey.export({ format: "der", type: "spki" }).subarray(12).toString("base64");
const signed = (body: string, ts: string) => sign(null, Buffer.from(`${ts}|${body}`), privateKey).toString("base64");

describe("verifyTelnyx", () => {
  const body = '{"data":{}}';
  const now = 1_800_000_000;
  const ts = String(now);
  it("accepts Telnyx's signature", () => expect(verifyTelnyx(body, signed(body, ts), ts, rawPub, now)).toBe(true));
  it("rejects a changed body", () => expect(verifyTelnyx(body + " ", signed(body, ts), ts, rawPub, now)).toBe(false));
  it("rejects an old timestamp", () => expect(verifyTelnyx(body, signed(body, ts), ts, rawPub, now + 600)).toBe(false));
  it("rejects missing headers", () => expect(verifyTelnyx(body, null, ts, rawPub, now)).toBe(false));
});

describe("inboundText", () => {
  const event = (payload: object, event_type = "message.received") => ({ data: { event_type, payload } });
  it("reads a reply", () => {
    const m = inboundText(event({ id: "m1", from: { phone_number: "+16025550100" }, to: [{ phone_number: "+16025360325" }], text: " Yes call me ", media: [{ url: "https://x/y.jpg" }] }));
    expect(m).toEqual({ id: "m1", from: "+16025550100", to: "+16025360325", text: "Yes call me", media: ["https://x/y.jpg"] });
    expect(replyNote(m!)).toBe("Text reply to Telnyx +16025360325:\nYes call me\nPicture: https://x/y.jpg");
  });
  it("ignores other events and empty texts", () => {
    expect(inboundText(event({ from: { phone_number: "+1" }, text: "hi" }, "message.sent"))).toBeNull();
    expect(inboundText(event({ from: { phone_number: "+16025550100" }, text: "  " }))).toBeNull();
    expect(inboundText(null)).toBeNull();
  });
});
