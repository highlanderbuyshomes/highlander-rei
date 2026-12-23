"use client";

import { useState, useTransition } from "react";
import { btnPrimary, card, cardTitle, pill, statLabel, statValue } from "../_ui/look";

type DispatchResult = {
  sent: number;
  skipped: number;
};

export default function DialerIntegrationPanel({
  configured,
  initialPending,
}: {
  configured: boolean;
  initialPending: number;
}) {
  const [pending, setPending] = useState(initialPending);
  const [result, setResult] = useState<DispatchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function dispatchAssignments() {
    setError(null);
    setResult(null);
    startTransition(async () => {
      const response = await fetch("/api/integrations/dialer/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 100 }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(data?.error ?? "The dialer dispatch failed.");
        return;
      }

      const nextResult = {
        sent: typeof data?.sent === "number" ? data.sent : 0,
        skipped: typeof data?.skipped === "number" ? data.skipped : 0,
      };
      setResult(nextResult);
      setPending((current) => Math.max(0, current - nextResult.sent));
    });
  }

  const off = !configured || pending === 0;
  return (
    <section className={`${card} p-5 sm:p-6`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className={cardTitle}>My Dialer queue</h2>
          <p className="mt-1 max-w-[560px] text-sm leading-relaxed text-muted">
            Qualified acquisition assignments are sent directly to the correct caller&apos;s seller queue. Call outcomes and DNC requests synchronize back to the property record.
          </p>
        </div>
        <span className={pill(configured ? "green" : "amber")}>{configured ? "Connected" : "Configuration required"}</span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-line bg-canvas/60 px-4 py-3">
          <div className={statLabel}>Pending</div>
          <div className={statValue}>{pending}</div>
        </div>
        <div className="rounded-lg border border-line bg-canvas/60 px-4 py-3">
          <div className={statLabel}>Batch size</div>
          <div className={statValue}>100</div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="button" onClick={dispatchAssignments} disabled={!configured || isPending || pending === 0} className={`${btnPrimary} ${off ? "cursor-not-allowed" : ""}`}>
          {isPending ? "Dispatching…" : "Send pending assignments"}
        </button>
        <a href="/admin/dialer/launch" className="text-sm font-medium text-navy hover:text-navy-deep">
          Open My Dialer →
        </a>
      </div>

      <div aria-live="polite" className="mt-3 min-h-5 text-sm">
        {result ? <span className="text-emerald-700">Sent {result.sent}; skipped {result.skipped}.</span> : null}
        {error ? <span className="text-red-700">{error}</span> : null}
      </div>
    </section>
  );
}
