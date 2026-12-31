"use client";

import { useState } from "react";
import { homeEvent } from "./actions";

export function ShareIcon() {
  return (
    // A curved forward arrow, drawn as an outline.
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden>
      <path d="M13.5 4.5 21.5 11l-8 6.5v-3.9c-4.9-.5-8 1.5-10 5.9.3-6 3.6-10.4 10-11.2Z" />
    </svg>
  );
}

/**
 * Share a home: the phone's share sheet opens with the address and a link to the home, ready to text or send.
 * (No share sheet: the address and link are copied.) Each share is counted for Steven.
 */
export default function ShareButton({ token, mls, address, preview, className }: { token: string; mls: string; address: string; preview: boolean; className: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = `${window.location.origin}/homes/${token}/${encodeURIComponent(mls)}`;
    let done = false;
    if (navigator.share) {
      try {
        await navigator.share({ title: address, text: address, url });
        done = true;
      } catch (e) {
        if ((e as Error)?.name === "AbortError") return;
      }
    }
    if (!done) {
      try {
        await navigator.clipboard.writeText(`${address}\n${url}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
        done = true;
      } catch {
        window.prompt("Copy this link", url);
        done = true;
      }
    }
    if (done && !preview) void homeEvent(token, mls, "share");
  };
  return (
    <button type="button" onClick={share} aria-label="Share this home" title={copied ? "Link copied" : "Share"} className={`relative grid h-10 w-10 place-items-center text-[#1a1a1a]/55 transition hover:text-[#1a1a1a] active:scale-90 ${className}`}>
      <ShareIcon />
      {copied && <span className="absolute -bottom-8 right-0 whitespace-nowrap bg-[#1a1a1a] px-2 py-1 text-[11px] text-white">Link copied</span>}
    </button>
  );
}
