import { expect, test } from "vitest";
import { agentFirstText } from "./agent-text";

test("first name, street address, sender", () => {
  expect(agentFirstText("Dana Smith", "123 Main St, Mesa", "Steven")).toBe(
    "Hey Dana, it's Steven with eXp. Any offers on 123 Main St? My client is an investor. Are you free for a call?",
  );
  expect(agentFirstText("", "9 Elm", "")).toBe("Hey there, it's Steven with eXp. Any offers on 9 Elm? My client is an investor. Are you free for a call?");
});

test("template tokens", async () => {
  const { fillAgentText } = await import("./agent-text");
  expect(fillAgentText("{agent} / {me} / {address}", "Lee Wong", "9 Elm Rd, Mesa", "Abraham")).toBe("Lee / Abraham / 9 Elm Rd");
});
