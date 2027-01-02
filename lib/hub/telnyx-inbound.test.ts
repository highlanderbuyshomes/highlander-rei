import { generateKeyPairSync, sign } from "node:crypto";
import { describe, expect, it } from "vitest";
import { callEvent, decodeCallState, encodeCallState, inboundText, replyNote, verifyTelnyx } from "./telnyx-inbound";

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


describe("callEvent", () => {
  it("round-trips our call state", () => {
    const client_state = encodeCallState({ k: "hlr", cell: "+16025550101", from: "+14807912957" });
    expect(callEvent({ data: { event_type: "call.answered", payload: { call_control_id: "cc1", client_state } } })).toMatchObject({
      type: "call.answered",
      callControlId: "cc1",
      state: { k: "hlr", cell: "+16025550101", from: "+14807912957" },
    });
  });
  it("reads test and ring states", () => {
    const test = encodeCallState({ k: "test", from: "+14809192344" });
    expect(callEvent({ data: { event_type: "call.answered", payload: { call_control_id: "c", client_state: test } } })?.state).toEqual({ k: "test", from: "+14809192344" });
    const ring = encodeCallState({ k: "ring", a: "ccA", caller: "+16025550100", line: "+14809192344" });
    expect(callEvent({ data: { event_type: "call.hangup", payload: { call_control_id: "c", client_state: ring } } })?.state).toEqual({ k: "ring", a: "ccA", caller: "+16025550100", line: "+14809192344" });
  });
  it("reads an incoming call", () => {
    const ev = callEvent({ data: { event_type: "call.initiated", payload: { call_control_id: "ccA", direction: "incoming", from: "+16025550100", to: "+14809192344", call_session_id: "s1" } } });
    expect(ev).toMatchObject({ direction: "incoming", from: "+16025550100", to: "+14809192344", sessionId: "s1", state: null });
  });
  it("ignores calls that aren't ours", () => {
    expect(callEvent({ data: { event_type: "call.answered", payload: { call_control_id: "cc1", client_state: "bm9wZQ==" } } })?.state).toBeNull();
    expect(callEvent({ data: { event_type: "call.answered", payload: {} } })).toBeNull();
  });
});

describe("call state for forwarding, voicemail and drops", () => {
  it("round-trips the new states", () => {
    const states = [
      { k: "hlr", cell: "+16025550100", from: "+16025550140", drop: "d1" },
      { k: "ring", a: "call-a", caller: "+16025550111", line: "+16025550140", i: 2 },
      { k: "vm", a: "call-a", caller: "+16025550111", line: "+16025550140" },
      { k: "drop", from: "+16025550140", d: "d1" },
    ] as const;
    for (const s of states) expect(decodeCallState(encodeCallState(s))).toEqual(s);
  });
  it("reads machine results and saved recordings", () => {
    const ev = callEvent({
      data: {
        event_type: "call.recording.saved",
        payload: {
          call_control_id: "c1",
          result: "machine",
          recording_urls: { mp3: "https://example.test/r.mp3" },
          recording_started_at: "2027-01-01T10:00:00Z",
          recording_ended_at: "2027-01-01T10:00:42Z",
        },
      },
    });
    expect(ev).toMatchObject({ result: "machine", recordingUrl: "https://example.test/r.mp3", recordingSecs: 42 });
  });
});
