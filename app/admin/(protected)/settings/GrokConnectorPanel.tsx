"use client";

import { useState } from "react";
import { card, cardTitle, pill } from "../_ui/look";

/** How Grok reaches Highlander: the connector link for grok.com, and whether Grok can write captions here. */
export default function GrokConnectorPanel({ url, xaiReady }: { url: string | null; xaiReady: boolean }) {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  const masked = url ? url.replace(/\/api\/mcp\/.+$/, "/api/mcp/••••••••••••") : "";
  return (
    <div className={`${card} space-y-2.5 p-5 sm:p-6`}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className={cardTitle}>Grok connector</h2>
        <span className={pill(url ? "green" : "amber")}>{url ? "Ready to add" : "Needs GROK_API_SECRET"}</span>
        <span className={pill(xaiReady ? "green" : "gray")}>{xaiReady ? "Grok writes captions" : "Caption writing needs XAI_API_KEY"}</span>
      </div>
      {url ? (
        <>
          <p className="text-xs text-muted">
            In grok.com, open Connectors → New Connector → Custom and paste this link. Grok can then see the deals queued on the Deals page, log each post and report buyers. Treat the link like a password.
          </p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-xs text-ink">{shown ? url : masked}</code>
            <button type="button" className="text-xs font-medium text-muted hover:text-ink" onClick={() => setShown((v) => !v)}>
              {shown ? "Hide" : "Show"}
            </button>
            <button
              type="button"
              className="text-xs font-medium text-navy hover:underline"
              onClick={() => {
                navigator.clipboard?.writeText(url).catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? "Copied" : "Copy link"}
            </button>
          </div>
        </>
      ) : (
        <p className="text-xs text-muted">Once GROK_API_SECRET is set in Vercel, the link to paste into Grok shows here.</p>
      )}
    </div>
  );
}
