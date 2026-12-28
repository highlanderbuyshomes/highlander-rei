"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { MessageSquare, Phone, X } from "lucide-react";
import { AGENT_TEXT_TEMPLATE, fillAgentText } from "@/lib/search/agent-text";
import { bulkTextAgents } from "./agent-lead";
import { startDealDial } from "./DealDialer";
import { TextFromSelect, useTextLine, type ReachListing } from "./AgentReach";
import { notify } from "./toast";


/** Shown when Deal Intelligence rows are ticked: call or text every selected listing's agent. */
export function BulkReachBar({ selected, onClear }: { selected: ReachListing[]; onClear: () => void }) {
  const [busy, setBusy] = useState<"dial" | null>(null);
  const plain = selected.map(({ id, address, mlsNumber }) => ({ id, address, mlsNumber }));
  const [texting, setTexting] = useState(false);
  const n = selected.length;

  const startDialer = async () => {
    setBusy("dial");
    await startDealDial(selected.map((listing) => ({ listing })));
    setBusy(null);
  };

  const btn = "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors disabled:opacity-50";
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-navy/[0.04] px-4 py-2.5">
        <span className="text-sm font-semibold text-ink">{n} selected</span>
        <span className="mx-1 h-4 w-px bg-line" />
        <button type="button" onClick={() => void startDialer()} disabled={!!busy} className={`${btn} bg-navy text-white hover:bg-navy/90`}>
          <Phone size={14} /> {busy === "dial" ? "Getting agents…" : "Single Line Dialer"}
        </button>
        <button type="button" onClick={() => setTexting(true)} disabled={!!busy} className={`${btn} border border-line bg-white text-ink hover:border-navy/40 hover:text-navy`}>
          <MessageSquare size={14} /> Text agents
        </button>
        <button type="button" onClick={onClear} className="ml-auto text-xs font-medium text-muted hover:text-ink">
          Clear
        </button>
      </div>
      {texting && <BulkTextModal listings={plain} onClose={() => setTexting(false)} />}
    </>
  );
}

function BulkTextModal({ listings, onClose }: { listings: ReachListing[]; onClose: () => void }) {
  const [template, setTemplate] = useState(AGENT_TEXT_TEMPLATE);
  const [busy, setBusy] = useState(false);
  const { lines, line, lineId, pickLine } = useTextLine("blast");
  const send = async () => {
    if (!line) return;
    setBusy(true);
    const r = await bulkTextAgents(listings, template, { via: line.via, number: line.number });
    setBusy(false);
    if (r.sent) notify(`Texted ${r.sent} agent${r.sent === 1 ? "" : "s"}${r.skipped ? ` · ${r.skipped} had no phone` : ""}`);
    if (r.failed.length) notify(`${r.failed.length} didn't send: ${r.failed[0]}`, true);
    if (!r.sent && !r.failed.length) notify("None of those listings have an agent phone.", true);
    onClose();
  };
  return createPortal(
    <>
      <div className="fixed inset-0 z-[180] bg-ink/30" onClick={busy ? undefined : onClose} />
      <div role="dialog" aria-label="Text agents" className="fixed left-1/2 top-1/2 z-[181] w-[min(480px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-5 text-left text-ink shadow-[0_24px_60px_-16px_rgba(17,17,16,0.35)]">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <div className="text-[15px] font-semibold">Text {listings.length} listing agent{listings.length === 1 ? "" : "s"}</div>
            <div className="text-xs text-muted">Each gets their own name and address, and a note on their GHL contact.</div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:bg-canvas hover:text-ink">
            <X size={16} />
          </button>
        </div>
        <div className="mb-3">
          <TextFromSelect lines={lines} lineId={lineId} onPick={pickLine} />
        </div>
        <textarea
          value={template}
          onChange={(e) => setTemplate(e.target.value)}
          rows={4}
          className="w-full resize-none rounded-xl border border-line bg-canvas/40 px-3.5 py-3 text-sm leading-relaxed outline-none focus:border-navy/40 focus:bg-white"
        />
        <p className="mt-1.5 text-[11px] text-muted">
          <code>{"{agent}"}</code>, <code>{"{address}"}</code> and <code>{"{me}"}</code> are filled in. First one: “{fillAgentText(template, "Dana Smith", listings[0]?.address ?? "", "you")}”
        </p>
        <div className="mt-4 flex justify-end">
          <button type="button" onClick={() => void send()} disabled={busy || !line || !template.trim()} className="inline-flex items-center gap-2 rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy/90 disabled:opacity-50">
            <MessageSquare size={15} />
            {busy ? "Sending…" : `Send ${listings.length} text${listings.length === 1 ? "" : "s"}`}
          </button>
        </div>
      </div>
    </>,
    document.body,
  );
}
