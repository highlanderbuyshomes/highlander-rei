"use client";

// The Buyers board's call session (BuyerDialer) on sample buyers, the one List View / Pipeline open on the
// Buyers board. (The Dialer page itself is ../../admin/(protected)/dialer/_ui/dialer-view.tsx.)
import { useState } from "react";
import { BuyerDialer } from "@/app/admin/(protected)/pipeline/_ui/buyer-dialer";
import { BoardProvider } from "@/app/admin/(protected)/pipeline/_ui/board-context";
import { PageHeader } from "@/app/admin/(protected)/hub-nav";
import { btnPrimary } from "@/app/admin/(protected)/_ui/look";
import type { DirectoryBuyer } from "@/lib/hub/buyer-directory";
import type { GhlText } from "@/lib/hub/ghl";

export function DialerDemo({ buyers, sampleTexts }: { buyers: DirectoryBuyer[]; sampleTexts: GhlText[] }) {
  const [open, setOpen] = useState(true);
  return (
    // A stand-in GHL address, so Call links show where they go (LeadConnector) in the preview.
    <BoardProvider board="buyers" contactBase="https://app.gohighlevel.com/v2/location/demo/contacts/detail/">
      <PageHeader active="dialer" title="Dialer" />
      <div className="p-8 text-sm text-muted">
        <p className="mb-4 max-w-md">The live Dialer opens the external My Dialer app. This is the Buyers call session that runs inside the admin, on sample buyers.</p>
        <button type="button" className={btnPrimary} onClick={() => setOpen(true)}>
          Start call session
        </button>
      </div>
      {open && <BuyerDialer buyers={buyers} sampleTexts={sampleTexts} onClose={() => setOpen(false)} />}
    </BoardProvider>
  );
}
