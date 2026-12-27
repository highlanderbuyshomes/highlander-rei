"use client";

import { useEffect, useState } from "react";
import type { ListingExtras } from "@/lib/search/listing-extras";
import { CallChooserHost, fmtNumber, useCallPicker } from "../pipeline/_ui/call-chooser";
import { addAgentLead, type AgentLeadInput } from "./agent-lead";
import type { ListingAgent } from "@/lib/search/listing-extras";

const digits = (p: string) => p.replace(/[^\d+]/g, "");

/** Listing agents (Call / Text / Email) under a Deal Search listing. */
type Listing = { id: string; address: string; mlsNumber: string };

export default function ListingExtrasPanel({ listing, compact = false }: { listing: Listing; compact?: boolean }) {
  return (
    <CallChooserHost>
      <Panel listing={listing} compact={compact} />
    </CallChooserHost>
  );
}

function Panel({ listing, compact }: { listing: Listing; compact: boolean }) {
  const listingId = listing.id;
  const [data, setData] = useState<ListingExtras | null | "error">(null);
  const pick = useCallPicker();
  // Agent name → what happened when they were added to Agent Outreach.
  const [added, setAdded] = useState<Record<string, string>>({});
  // Reaching an agent (call, text or email) makes them an Agent Outreach lead; once per agent per listing view.
  const reached = (a: ListingAgent, how: AgentLeadInput["how"]) => {
    if (added[a.name]) return;
    setAdded((m) => ({ ...m, [a.name]: "Adding to Agent Outreach…" }));
    void addAgentLead({ name: a.name, phone: a.phone, email: a.email, office: a.office, listing: { address: listing.address, mlsNumber: listing.mlsNumber }, how }).then((r) =>
      setAdded((m) => ({ ...m, [a.name]: "error" in r ? `Couldn't add to Agent Outreach: ${r.error}` : r.created ? "Added to Agent Outreach" : "Already in Agent Outreach · note added" })),
    );
  };

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`/api/admin/search/listing-extras?id=${encodeURIComponent(listingId)}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : "error"))
      .then(setData)
      .catch(() => {});
    return () => ctrl.abort();
  }, [listingId]);

  const box = compact ? "rounded-lg border border-line bg-white p-2.5" : "rounded-xl border border-line bg-white p-4";
  const label = "text-[11px] font-medium uppercase tracking-[0.08em] text-muted/80";
  if (data === null) return <div className={`${box} ${compact ? "my-2 text-xs" : "my-3 text-sm"} text-muted`}>Loading listing agents…</div>;
  if (data === "error") return <div className={`${box} ${compact ? "my-2 text-xs" : "my-3 text-sm"} text-muted`}>Couldn&apos;t load listing agents.</div>;
  const btn = "inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-navy/40 hover:text-navy";

  return (
    <div className={compact ? "my-2 text-left" : "my-3"}>
      <section className={box}>
        <div className={label}>Listing agents</div>
        {data.agents.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{data.mlsError ? "MLS lookup failed. Try again in a moment." : "No listing agent on this record."}</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {data.agents.map((a) => (
              <li key={a.role} className="py-2 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className="text-sm font-semibold text-ink">{a.name}</span>
                  <span className="text-[11px] text-muted">{a.role}</span>
                </div>
                {(a.office || a.phone) && <div className="truncate text-xs text-muted">{[a.office, a.phone && fmtNumber(a.phone)].filter(Boolean).join(" · ")}</div>}
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {a.phone && (
                    <>
                      <a
                        href={`tel:${digits(a.phone)}`}
                        onClick={(e) => {
                          reached(a, "Called");
                          if (!pick) return;
                          e.preventDefault();
                          pick({ phone: a.phone, name: a.name, href: `tel:${digits(a.phone!)}` });
                        }}
                        className={btn}
                      >
                        Call
                      </a>
                      <a href={`sms:${digits(a.phone)}`} onClick={() => reached(a, "Texted")} className={btn}>
                        Text
                      </a>
                    </>
                  )}
                  {a.email && (
                    <a href={`mailto:${a.email}`} onClick={() => reached(a, "Emailed")} className={btn}>
                      Email
                    </a>
                  )}
                </div>
                {added[a.name] && <div className={`mt-1 text-[11px] ${added[a.name].startsWith("Couldn't") ? "text-red-600" : "text-emerald-700"}`}>{added[a.name]}</div>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
