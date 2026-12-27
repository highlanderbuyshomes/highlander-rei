import { expect, test } from "vitest";
import { Prisma } from "@prisma/client";
import { inlineSql } from "./prepared";
import { candidateBaseSql } from "./load";
import { compsBaseSql } from "./load-comps";
import { buysBaseSql } from "./load-investor-buys";

test("inlineSql quotes strings, keeps numbers, leaves no placeholders", () => {
  const q = Prisma.sql`SELECT ${"it's"} AS a, ${42} AS b, ${Prisma.raw("c")} FROM t WHERE x ~* ${"(a|b)"}`;
  expect(inlineSql(q)).toBe("SELECT 'it''s' AS a, 42 AS b, c FROM t WHERE x ~* '(a|b)'");
});

test("the prepared view queries inline cleanly and carry the columns searches read", () => {
  const cand = inlineSql(candidateBaseSql());
  for (const col of ["status", "price", "city", "pool", "levels", "closed", "mls", "distress", "motivated"]) expect(cand).toContain(col);
  expect(cand).not.toMatch(/\$\d/);
  expect(inlineSql(compsBaseSql())).not.toMatch(/cutoff|\$\d/);
  expect(inlineSql(buysBaseSql(null))).toContain(`l."soldDate" IS NOT NULL`);
});
