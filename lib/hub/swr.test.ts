import assert from "node:assert/strict";
import { test, vi } from "vitest";

vi.mock("next/server", () => ({ after: (fn: () => unknown) => void fn() }));
const { forget, swr } = await import("./swr");

test("swr: fresh hits skip the load, stale serves the old value and refreshes, forget reloads", async () => {
  vi.useFakeTimers();
  let n = 0;
  const load = async () => ++n;
  assert.equal((await swr("k", 1000, 10_000, load)).value, 1);
  assert.equal((await swr("k", 1000, 10_000, load)).value, 1);
  vi.advanceTimersByTime(2000);
  // Stale: the old value now, the refresh behind it.
  assert.equal((await swr("k", 1000, 10_000, load)).value, 1);
  await vi.runAllTimersAsync();
  assert.equal((await swr("k", 1000, 10_000, load)).value, 2);
  forget("k");
  assert.equal((await swr("k", 1000, 10_000, load)).value, 3);
  vi.useRealTimers();
});
