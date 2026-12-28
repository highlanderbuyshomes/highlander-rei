"use client";

import { useEffect, useState } from "react";
import type { ListingExtras } from "@/lib/search/listing-extras";
import { CallChooserHost } from "../pipeline/_ui/call-chooser";
import { AgentRow, loadAgents, type ReachListing } from "./AgentReach";

/** Listing agents (Call / Text / Email) on a Deal Search listing: the Detail view and the map card. */
export default function ListingExtrasPanel({ listing, compact = false }: { listing: ReachListing; compact?: boolean }) {
  return (
    <CallChooserHost prefer="agents">
      <Panel listing={listing} compact={compact} />
    </CallChooserHost>
  );
}

function Panel({ listing, compact }: { listing: ReachListing; compact: boolean }) {
  const [data, setData] = useState<ListingExtras | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    void loadAgents(listing.id).then((d) => live && setData(d));
    return () => {
      live = false;
    };
  }, [listing.id]);

  const agents = data?.agents ?? [];
  return (
    <section className={`${compact ? "my-2 rounded-xl p-3" : "my-4 rounded-2xl p-4"} border border-line bg-white text-left`}>
      <div className="mb-3 text-[11px] font-medium uppercase tracking-[0.08em] text-muted/80">{agents.length > 1 ? "Listing agents" : "Listing agent"}</div>
      {data === undefined ? (
        <div className="space-y-2.5">
          <div className="flex items-center gap-3">
            <span className="h-9 w-9 animate-pulse rounded-full bg-canvas" />
            <span className="h-3.5 flex-1 animate-pulse rounded bg-canvas" />
          </div>
          <div className="h-9 animate-pulse rounded-lg bg-canvas" />
        </div>
      ) : !agents.length ? (
        <p className="text-sm text-muted">{data?.mlsError ? "MLS lookup failed. Try again in a moment." : data ? "No listing agent on this record." : "Couldn't load the listing agent."}</p>
      ) : (
        <div className={`${compact ? "" : "grid gap-4 sm:grid-cols-2"} divide-line [&>*]:min-w-0 ${compact ? "divide-y [&>*]:py-3 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0" : ""}`}>
          {agents.map((a) => (
            <AgentRow key={a.role} agent={a} listing={listing} showEmail={!compact} />
          ))}
        </div>
      )}
    </section>
  );
}
