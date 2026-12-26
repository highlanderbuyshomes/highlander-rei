import { after } from "next/server";

type Entry<T> = { at: number; value: T };
const store = new Map<string, Entry<unknown>>();
const inflight = new Map<string, Promise<Entry<unknown>>>();

/**
 * Stale-while-revalidate in this server instance's memory. Fresh for `freshMs`; after that, up to
 * `staleMs` old, the last value is served at once and refreshed after the response. Older or missing:
 * loads now. One load at a time per key. Returns when the value was loaded, so callers can lay newer
 * changes over it.
 */
export async function swr<T>(key: string, freshMs: number, staleMs: number, load: () => Promise<T>): Promise<Entry<T>> {
  const hit = store.get(key) as Entry<T> | undefined;
  const age = hit ? Date.now() - hit.at : Infinity;
  const refresh = () => {
    let p = inflight.get(key) as Promise<Entry<T>> | undefined;
    if (!p) {
      p = load()
        .then((value) => {
          const e = { at: Date.now(), value };
          store.set(key, e);
          return e;
        })
        .finally(() => inflight.delete(key));
      inflight.set(key, p);
    }
    return p;
  };
  if (hit && age < freshMs) return hit;
  if (hit && age < staleMs) {
    const bg = () => refresh().then(() => undefined, (e) => console.error(`swr ${key}`, e));
    try {
      after(bg);
    } catch {
      void bg();
    }
    return hit;
  }
  return refresh();
}

/** Drop cached values whose key starts with `prefix` (the next read loads fresh). */
export function forget(prefix: string) {
  for (const k of store.keys()) if (k.startsWith(prefix)) store.delete(k);
}
