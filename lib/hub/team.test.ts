import { expect, test } from "vitest";
import { shownInTeam } from "./team";

const eddie = { id: "u1", name: "Eddie Ramos" };
const abraham = { id: "u2", name: "Abraham Diaz" };

test("Eddie is off the team until Settings says otherwise", () => {
  expect(shownInTeam(eddie, null)).toBe(false);
  expect(shownInTeam(abraham, null)).toBe(true);
});

test("a saved list wins", () => {
  expect(shownInTeam(eddie, [])).toBe(true);
  expect(shownInTeam(abraham, ["u2"])).toBe(false);
});
