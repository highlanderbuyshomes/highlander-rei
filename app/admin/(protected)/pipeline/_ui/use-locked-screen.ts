"use client";

import { useEffect } from "react";

/**
 * Pins the page to the screen while mounted: the document can't scroll, and `--app-h` tracks the
 * visible height (it shrinks when the phone keyboard opens) so the layout fits above the keyboard
 * instead of iOS sliding the whole page up.
 */
export function useLockedScreen() {
  useEffect(() => {
    const html = document.documentElement;
    html.classList.add("app-locked");
    const vv = window.visualViewport;
    const fit = () => {
      const h = vv?.height ?? window.innerHeight;
      html.style.setProperty("--app-h", `${Math.round(h)}px`);
      // Where the visible area starts: iOS can pan it down when the keyboard opens; screens sit there.
      html.style.setProperty("--app-top", `${Math.max(0, Math.round(vv?.offsetTop ?? 0))}px`);
      // Keyboard is up when the visible area is well short of the window.
      html.toggleAttribute("data-kb", window.innerHeight - h > 120);
      // iOS scrolls the page to reveal a focused field; put it back.
      // Instantly: a smooth scroll here is the slow downward float.
      if (window.scrollY || window.scrollX) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    };
    fit();
    vv?.addEventListener("resize", fit);
    vv?.addEventListener("scroll", fit);
    window.addEventListener("resize", fit);
    return () => {
      vv?.removeEventListener("resize", fit);
      vv?.removeEventListener("scroll", fit);
      window.removeEventListener("resize", fit);
      html.classList.remove("app-locked");
      html.removeAttribute("data-kb");
      html.style.removeProperty("--app-h");
      html.style.removeProperty("--app-top");
    };
  }, []);
}
