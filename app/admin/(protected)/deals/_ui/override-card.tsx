"use client";

import { useEffect } from "react";
import type { FbDeal } from "@/lib/fb-deals/model";
import { btnPrimary, btnSecondary } from "../../_ui/look";

/**
 * Send to Grok without the listing agent's yes on record: a centered card over everything,
 * Cancel or Override. The override is written to Permission records with who and when.
 */
export function OverrideCard({ deal, busy, onCancel, onOverride }: { deal: FbDeal; busy: boolean; onCancel: () => void; onOverride: () => void }) {
  useEffect(() => {
    // Capture phase, so Escape closes this card and not the drawer under it.
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onCancel();
    };
    document.addEventListener("keydown", esc, true);
    return () => document.removeEventListener("keydown", esc, true);
  }, [onCancel]);

  const agent = deal.listingAgent?.name || (deal.permission && deal.permission.agentName !== "Listing agent" ? deal.permission.agentName : "") || "the listing agent";
  const said = deal.status === "declined";
  const asked = !!deal.permission?.sentAt;

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center p-4" role="dialog" aria-modal="true" aria-labelledby="override-title">
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]" onClick={onCancel} />
      <div className="animate-menu-in relative w-full max-w-[420px] rounded-2xl border border-line bg-white p-6 text-center shadow-[0_24px_60px_-16px_rgba(17,17,16,0.35)]">
        <div className={`mx-auto mb-3 grid h-11 w-11 place-items-center rounded-full ${said ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden>
            <path d="M12 9v4M12 17h.01" />
            <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
          </svg>
        </div>
        <h2 id="override-title" className="text-base font-semibold text-ink">
          {said ? `${agent} said no` : "You haven't gotten a yes from the agent"}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {said
            ? "They turned down sharing this listing. Override only if they've since said yes another way."
            : asked
              ? `Highlander hasn't seen a yes from ${agent} yet. If they said yes another way (a text to your phone, a call, an email), you can override and Grok starts posting.`
              : `No permission text has gone to ${agent} from Highlander. If you already have their okay, you can override and Grok starts posting.`}
        </p>
        <p className="mt-2 text-xs text-muted">The override is saved in Permission records with your name and the time. Keep their written yes.</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" className={btnSecondary} onClick={onCancel} autoFocus>
            Cancel
          </button>
          <button type="button" className={btnPrimary} disabled={busy} onClick={onOverride}>
            {busy ? "Sending…" : "Override"}
          </button>
        </div>
      </div>
    </div>
  );
}
