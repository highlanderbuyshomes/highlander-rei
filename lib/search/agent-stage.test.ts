import { expect, test } from "vitest";
import { pickAgentStage } from "./agent-stage";

test("Contacted stage if there is one, else the first by position", () => {
  expect(pickAgentStage([{ id: "b", name: "Investor Friendly", position: 2 }, { id: "a", name: "New", position: 1 }, { id: "c", name: "Contacted", position: 3 }])?.id).toBe("c");
  expect(pickAgentStage([{ id: "b", name: "Deal Sent", position: 2 }, { id: "a", name: "New", position: 1 }])?.id).toBe("a");
  expect(pickAgentStage([])).toBeNull();
});
