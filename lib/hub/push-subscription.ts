export type SavedSubscription = { endpoint: string; p256dh: string; auth: string };

const s = (v: unknown, max: number) => (typeof v === "string" && v.length > 0 && v.length <= max ? v : null);

/** A browser's PushSubscription.toJSON(), checked before it's stored; null when it isn't one. */
export function parseSubscription(body: unknown): SavedSubscription | null {
  if (!body || typeof body !== "object") return null;
  const b = body as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  const endpoint = s(b.endpoint, 2048);
  const p256dh = s(b.keys?.p256dh, 512);
  const auth = s(b.keys?.auth, 512);
  if (!endpoint || !p256dh || !auth || !endpoint.startsWith("https://")) return null;
  return { endpoint, p256dh, auth };
}
