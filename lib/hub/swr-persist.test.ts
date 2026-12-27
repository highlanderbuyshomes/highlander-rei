import assert from "node:assert/strict";
import { test, vi } from "vitest";

// hub_kv in memory: SELECT value … WHERE key = $1, INSERT … VALUES ($1, $2, now()).
const kv = new Map<string, unknown>();
vi.mock("./db", () => ({
  sql: async (strings: TemplateStringsArray, ...vals: unknown[]) => {
    const q = strings.join("?");
    if (q.startsWith("SELECT")) return kv.has(String(vals[0])) ? [{ value: kv.get(String(vals[0])) }] : [];
    kv.set(String(vals[0]), JSON.parse(String(vals[1])));
    return [];
  },
}));
vi.mock("next/server", () => ({ after: (fn: () => unknown) => void fn() }));

test("a new instance serves the saved snapshot, refreshes behind it, and forget skips it", async () => {
  const first = await import("./swr");
  let n = 0;
  const load = async () => ({ n: ++n });
  const opts = { persistMs: 60_000 };
  assert.deepEqual((await first.swr("p", 1000, 5000, load, opts)).value, { n: 1 });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(kv.size, 1);

  // A new server instance (fresh module memory), past the fresh window.
  vi.resetModules();
  const second = await import("./swr");
  const saved = [...kv.values()][0] as { at: number };
  saved.at -= 2000;
  assert.deepEqual((await second.swr("p", 1000, 5000, load, opts)).value, { n: 1 }, "saved value, no wait");
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(n, 2, "refreshed in the background");
  assert.deepEqual((await second.swr("p", 1000, 5000, load, opts)).value, { n: 2 });

  second.forget("p");
  assert.deepEqual((await second.swr("p", 1000, 5000, load, opts)).value, { n: 3 }, "forget loads fresh");
});
