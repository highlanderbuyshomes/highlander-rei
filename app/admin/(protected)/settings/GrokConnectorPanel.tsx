"use client";

import { useState } from "react";
import { btnSecondary, card, pill } from "../_ui/look";
import { CardHead, Icon, rowBtn } from "./SettingsIcon";

/** How Grok reaches Highlander: the connector link for grok.com (Connectors → Custom). */
export default function GrokConnectorPanel({ url }: { url: string | null; xaiReady?: boolean }) {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  const masked = url ? url.replace(/\/api\/mcp\/.+$/, "/api/mcp/••••••••••••") : "";
  return (
    <div className={`${card} flex flex-col gap-4 p-5 sm:p-6`}>
      <CardHead icon="sparkle" title="Grok">
        <span className={pill(url ? "green" : "amber")}>{url ? "Ready" : "Not set up"}</span>
      </CardHead>
      {url ? (
        <>
          <div className="flex items-center gap-2">
            <code className="flex h-9 min-w-0 flex-1 items-center truncate rounded-lg border border-line bg-canvas px-3 text-xs text-ink">{shown ? url : masked}</code>
            <button type="button" className={rowBtn} onClick={() => setShown((v) => !v)} aria-label={shown ? "Hide link" : "Show link"} title={shown ? "Hide" : "Show"}>
              <Icon name={shown ? "x" : "link"} />
            </button>
            <button
              type="button"
              className={btnSecondary}
              onClick={() => {
                navigator.clipboard?.writeText(url).catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              <Icon name={copied ? "check" : "link"} className="h-4 w-4 text-muted" />
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </>
      ) : (
        <p className="text-xs text-muted">Needs <code>GROK_API_SECRET</code>.</p>
      )}
    </div>
  );
}
