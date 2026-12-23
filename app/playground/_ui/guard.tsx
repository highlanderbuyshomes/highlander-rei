"use client";

/**
 * Keeps the playground from leaving the playground:
 * - Server action calls (any request with a `Next-Action` header) are logged and never sent, so a click
 *   can't reach the database or GHL. The call stays pending: buttons show their busy state and
 *   optimistic UI stays put, which is what you want when styling. Screens in REJECT_ACTIONS_ON get a
 *   rejection instead, for views that fall back on failure.
 * - Same-origin /api/* fetches get a 503 JSON reply instead of reaching the real routes.
 * - Links and GET forms that point at /admin/* are rewritten to the matching /playground screen
 *   (or blocked when there isn't one), so the rail, tabs and filters keep working on sample data.
 */

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { toPlayground } from "../_screens";

/** Screens whose views wait on an action and fall back when it fails (the dialer's call history): reject there instead of hanging. */
const REJECT_ACTIONS_ON = ["/playground/dialer"];

const hasActionHeader = (h: HeadersInit | undefined) => {
  if (!h) return false;
  if (h instanceof Headers) return h.has("next-action");
  if (Array.isArray(h)) return h.some(([k]) => k.toLowerCase() === "next-action");
  return Object.keys(h).some((k) => k.toLowerCase() === "next-action");
};

declare global {
  interface Window {
    __playgroundFetch?: boolean;
  }
}

// Runs when this module loads, before any view's effects can fire an action.
if (typeof window !== "undefined" && !window.__playgroundFetch) {
  window.__playgroundFetch = true;
  const real = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input), window.location.href);
    const headers = init?.headers ?? (input instanceof Request ? input.headers : undefined);
    if (hasActionHeader(headers)) {
      const reject = REJECT_ACTIONS_ON.includes(window.location.pathname);
      console.info(`[playground] server action blocked (${reject ? "rejected" : "left pending"})`);
      return reject ? Promise.reject(new Error("Server actions are off in the playground.")) : new Promise<Response>(() => {});
    }
    if (url.origin === window.location.origin && url.pathname.startsWith("/api/")) {
      console.info("[playground] API call blocked:", url.pathname + url.search);
      return Promise.resolve(Response.json({ error: "API calls are off in the playground." }, { status: 503 }));
    }
    return real(input, init);
  };
}

export function PlaygroundGuard() {
  const router = useRouter();
  useEffect(() => {
    const go = (url: URL, e: Event) => {
      if (url.origin !== window.location.origin) return;
      if (!url.pathname.startsWith("/admin") && !url.pathname.startsWith("/api")) return;
      e.preventDefault();
      e.stopPropagation();
      const to = toPlayground(url);
      if (to) router.push(to);
      else console.info("[playground] link has no playground screen:", url.pathname);
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (a && !a.target) go(new URL(a.href, window.location.href), e);
    };
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement;
      // Forms bound to server actions have no plain action URL; the fetch guard handles those.
      const raw = form.getAttribute("action");
      if (!raw || raw.startsWith("javascript:") || form.method.toLowerCase() !== "get") return;
      const url = new URL(raw, window.location.href);
      for (const [k, v] of new FormData(form)) if (typeof v === "string") url.searchParams.set(k, v);
      go(url, e);
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
    };
  }, [router]);
  // A small corner menu instead of a second left panel: hidden inside the phone frame and on the phone page.
  const show = useSyncExternalStore(
    () => () => {},
    () => window.self === window.top && !window.location.pathname.startsWith("/playground/phone"),
    () => false,
  );
  if (!show) return null;
  const phone = () => router.push(`/playground/phone?src=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  return (
    <div className="fixed bottom-4 right-4 z-[200] flex items-center gap-1 rounded-full border border-line bg-white/95 p-1 text-xs font-medium text-ink shadow-lg backdrop-blur">
      <span className="px-2 text-muted">Playground</span>
      <button type="button" onClick={phone} className="rounded-full px-3 py-1.5 hover:bg-canvas">Phone view</button>
      <Link href="/playground/screens" className="rounded-full px-3 py-1.5 hover:bg-canvas">All screens</Link>
    </div>
  );
}
