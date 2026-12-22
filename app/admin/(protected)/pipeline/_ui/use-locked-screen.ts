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
      // Keyboard is up when the visible area is well short of the window.
      html.toggleAttribute("data-kb", window.innerHeight - h > 120);
      // iOS scrolls the page to reveal a focused field; put it back.
      if (window.scrollY || window.scrollX) window.scrollTo(0, 0);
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
    };
  }, []);
}
