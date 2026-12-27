import { after } from "next/server";
import { gunzipSync, gzipSync } from "node:zlib";
import { sql } from "./db";

type Entry<T> = { at: number; value: T };
const store = new Map<string, Entry<unknown>>();
const inflight = new Map<string, Promise<Entry<unknown>>>();
/** Keys forgotten since: the next read loads fresh instead of taking the saved snapshot. */
const skipSaved = new Set<string>();
const lastSaved = new Map<string, number>();

/** Bump when a cached value's shape changes, so a new deploy ignores old snapshots. */
const SNAPSHOT_VERSION = 1;
const kvKey = (key: string) => `swr:v${SNAPSHOT_VERSION}:${key}`;
/** Don't rewrite a key's snapshot more often than this. */
const SAVE_EVERY_MS = 2 * 60_000;

export type SwrOptions = {
  /**
   * Also keep the last value in the database (gzipped, hub_kv), so a new server instance serves it at once
   * and refreshes behind it instead of waiting on the load. Snapshots older than this many ms are ignored.
   */
  persistMs?: number;
};

async function readSaved<T>(key: string, maxMs: number): Promise<Entry<T> | null> {
  const rows = await sql`SELECT value FROM hub_kv WHERE key = ${kvKey(key)}`.catch(() => []);
  const v = rows[0]?.value as { at?: number; z?: string } | undefined;
  if (!v?.at || !v.z || Date.now() - v.at > maxMs) return null;
  try {
    return { at: v.at, value: JSON.parse(gunzipSync(Buffer.from(v.z, "base64")).toString("utf8")) as T };
  } catch {
    return null;
  }
}

async function save(key: string, e: Entry<unknown>) {
  if (Date.now() - (lastSaved.get(key) ?? 0) < SAVE_EVERY_MS) return;
  lastSaved.set(key, Date.now());
  const z = gzipSync(JSON.stringify(e.value)).toString("base64");
  await sql`
    INSERT INTO hub_kv (key, value, updated_at) VALUES (${kvKey(key)}, ${JSON.stringify({ at: e.at, z })}, now())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`.catch((err) => console.error(`swr save ${key}`, err));
}

function later(fn: () => Promise<unknown>) {
  try {
    after(fn);
  } catch {
    void fn();
  }
}

/**
 * Stale-while-revalidate in this server instance's memory. Fresh for `freshMs`; after that, up to
 * `staleMs` old, the last value is served at once and refreshed after the response. Older or missing:
 * loads now, unless `persistMs` is set and the database holds a snapshot younger than that, which is
 * served the same way. One load at a time per key. Returns when the value was loaded, so callers can lay
 * newer changes over it.
 */
export async function swr<T>(key: string, freshMs: number, staleMs: number, load: () => Promise<T>, opts: SwrOptions = {}): Promise<Entry<T>> {
  const refresh = () => {
    let p = inflight.get(key) as Promise<Entry<T>> | undefined;
    if (!p) {
      p = load()
        .then((value) => {
          const e = { at: Date.now(), value };
          store.set(key, e);
          skipSaved.delete(key);
          if (opts.persistMs) later(() => save(key, e));
          return e;
        })
        .finally(() => inflight.delete(key));
      inflight.set(key, p);
    }
    return p;
  };
  const inBackground = () => later(() => refresh().then(() => undefined, (e) => console.error(`swr ${key}`, e)));

  let hit = store.get(key) as Entry<T> | undefined;
  if (!hit && opts.persistMs && !skipSaved.has(key) && !inflight.has(key)) {
    const saved = await readSaved<T>(key, opts.persistMs);
    if (saved && !store.has(key)) {
      store.set(key, saved);
      lastSaved.set(key, saved.at);
    }
    hit = store.get(key) as Entry<T> | undefined;
  }
  const age = hit ? Date.now() - hit.at : Infinity;
  if (hit && age < freshMs) return hit;
  if (hit && age < Math.max(staleMs, opts.persistMs ?? 0)) {
    inBackground();
    return hit;
  }
  return refresh();
}

/** Drop cached values whose key starts with `prefix` (the next read loads fresh, skipping saved snapshots). */
export function forget(prefix: string) {
  for (const k of store.keys()) {
    if (k.startsWith(prefix)) {
      store.delete(k);
      skipSaved.add(k);
    }
  }
}
