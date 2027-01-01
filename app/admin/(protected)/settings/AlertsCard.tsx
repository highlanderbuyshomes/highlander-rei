"use client";

import { useEffect, useState, useTransition } from "react";
import { sendTestAlert } from "./alert-actions";
import { btnPrimary, btnSecondary, card, cardTitle, errBox, okBox } from "../_ui/look";

type State = "loading" | "unsupported" | "install" | "blocked" | "off" | "on";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function urlBase64ToUint8Array(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

async function registration() {
  return (await navigator.serviceWorker.getRegistration("/")) ?? (await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }));
}

/** Turn on / test / turn off push alerts for this device. */
export default function AlertsCard() {
  const [state, setState] = useState<State>("loading");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    (async () => {
      const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      if (!supported) return setState(isIos() && !isStandalone() ? "install" : "unsupported");
      if (Notification.permission === "denied") return setState("blocked");
      const sub = await (await registration()).pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);

  const turnOn = () =>
    start(async () => {
      setMsg(null);
      try {
        if (!KEY) throw new Error("Add the VAPID keys to Highlander's Vercel settings.");
        const perm = await Notification.requestPermission();
        if (perm !== "granted") {
          setState(perm === "denied" ? "blocked" : "off");
          return;
        }
        const reg = await registration();
        const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(KEY) }));
        const res = await fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
        if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Couldn't save this device.");
        setState("on");
        setMsg({ ok: true, text: "Phone alerts are on for this device." });
      } catch (e) {
        setMsg({ ok: false, text: e instanceof Error ? e.message : "Couldn't turn alerts on." });
      }
    });

  const turnOff = () =>
    start(async () => {
      setMsg(null);
      const sub = await (await registration()).pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/unsubscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => null);
        await sub.unsubscribe().catch(() => null);
      }
      setState("off");
    });

  const test = () =>
    start(async () => {
      setMsg(null);
      const r = await sendTestAlert();
      setMsg("error" in r ? { ok: false, text: r.error } : { ok: true, text: "Test alert sent. It should pop up in a few seconds." });
    });

  return (
    <section className={`${card} flex flex-col gap-3 p-5 sm:p-6`}>
      <div>
        <h2 className={cardTitle}>Phone alerts</h2>
        <p className="mt-1 text-xs text-muted">Missed calls, texts and new leads pop up on this device like any app. Tap one to open it in Highlander.</p>
      </div>
      {state === "loading" && <p className="text-xs text-muted">Checking this device…</p>}
      {state === "install" && (
        <p className="rounded-lg border border-line bg-[var(--hl-accent-soft)] px-4 py-3 text-xs leading-relaxed text-ink">
          On iPhone, tap <span className="font-semibold">Share</span> → <span className="font-semibold">Add to Home Screen</span>, then open Highlander from your Home Screen and come back here.
        </p>
      )}
      {state === "unsupported" && <p className="text-xs text-muted">This browser can&apos;t show alerts. Try Chrome, Edge or Safari, or Highlander from your Home Screen.</p>}
      {state === "blocked" && <p className="text-xs text-muted">Alerts are blocked for Highlander. Allow notifications for this site in your phone or browser settings, then reload.</p>}
      {state === "off" && (
        <div>
          <button type="button" className={btnPrimary} onClick={turnOn} disabled={pending}>
            {pending ? "Turning on…" : "Turn on phone alerts"}
          </button>
        </div>
      )}
      {state === "on" && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-ink">Phone alerts are on for this device.</span>
          <button type="button" className={btnPrimary} onClick={test} disabled={pending}>
            Send test alert
          </button>
          <button type="button" className={btnSecondary} onClick={turnOff} disabled={pending}>
            Turn off
          </button>
        </div>
      )}
      {msg && <div className={msg.ok ? okBox : errBox}>{msg.text}</div>}
    </section>
  );
}
