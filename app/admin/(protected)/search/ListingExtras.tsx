"use client";

import { useEffect, useState } from "react";
import type { ListingExtras } from "@/lib/search/listing-extras";
import { CallChooserHost, fmtNumber, useCallPicker } from "../pipeline/_ui/call-chooser";
import { addAgentLead, type AgentLeadInput } from "./agent-lead";
import type { ListingAgent } from "@/lib/search/listing-extras";

const money = (v: number | null) => (v == null ? "—" : v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }));
const digits = (p: string) => p.replace(/[^\d+]/g, "");

/** Listing agents (Call / Text) and what's owed on the property, under a Deal Search listing. */
type Listing = { id: string; address: string; mlsNumber: string };

export default function ListingExtrasPanel({ listing, curbviewHref }: { listing: Listing; curbviewHref: string | null }) {
  return (
    <CallChooserHost>
      <Panel listing={listing} curbviewHref={curbviewHref} />
    </CallChooserHost>
  );
}

function Panel({ listing, curbviewHref }: { listing: Listing; curbviewHref: string | null }) {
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

  const box = "rounded-xl border border-line bg-white p-4";
  const label = "text-[11px] font-medium uppercase tracking-[0.08em] text-muted/80";
  if (data === null) return <div className={`${box} my-3 text-sm text-muted`}>Loading listing agents and mortgage…</div>;
  if (data === "error") return <div className={`${box} my-3 text-sm text-muted`}>Couldn&apos;t load listing agents and mortgage.</div>;
  const m = data.mortgage;
  const btn = "inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-navy/40 hover:text-navy";

  return (
    <div className="my-3 grid gap-3 md:grid-cols-2">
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

      <section className={box}>
        <div className="flex items-center justify-between gap-2">
          <span className={label}>Mortgage</span>
          {m.freeAndClear != null && (
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${m.freeAndClear ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
              {m.freeAndClear ? "Free and clear" : "Has a mortgage"}
            </span>
          )}
        </div>
        {m.estimatedOwed == null && m.lines.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No public-record loan data for this property yet.</p>
        ) : (
          <dl className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 text-sm">
            {m.estimatedOwed != null && (
              <>
                <dt className="text-muted">Est. owed</dt>
                <dd className="text-right font-semibold tabular-nums text-ink">{money(m.estimatedOwed)}</dd>
              </>
            )}
            {m.estimatedValue != null && (
              <>
                <dt className="text-muted">Est. value</dt>
                <dd className="text-right tabular-nums">{money(m.estimatedValue)}</dd>
              </>
            )}
            {m.estimatedEquity != null && (
              <>
                <dt className="text-muted">Est. equity</dt>
                <dd className="text-right tabular-nums">
                  {money(m.estimatedEquity)}
                  {m.estimatedEquityPct != null && <span className="text-muted"> ({Math.round(m.estimatedEquityPct)}%)</span>}
                </dd>
              </>
            )}
            {m.lines.map((l) => (
              <div key={`${l.source}:${l.label}`} className="contents">
                <dt className="truncate text-muted" title={`${l.label} (${l.source})`}>
                  {l.label}
                </dt>
                <dd className="truncate text-right" title={l.value}>
                  {l.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
        <p className="mt-2 text-[11px] leading-snug text-muted">
          Estimate from public records (value minus equity). Recorded loans are in{" "}
          {curbviewHref ? (
            <a href={curbviewHref} target="_blank" rel="noopener noreferrer" className="font-medium text-navy hover:underline">
              CurbView Tax ↗
            </a>
          ) : (
            "CurbView Tax"
          )}
          .
        </p>
      </section>
    </div>
  );
}
