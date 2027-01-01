"use client";

import { useEffect } from "react";

/** Keeps the push-alert service worker (public/sw.js) registered and current for signed-in users. */
export default function RegisterSW() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => null);
  }, []);
  return null;
}
