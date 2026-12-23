"use client";

import { useState } from "react";
import { btnPrimary, card, cardTitle } from "../_ui/look";

type SyncResult = {
  fetched: number;
  propertiesCreated: number;
  propertiesUpdated: number;
  listingsCreated: number;
  listingsUpdated: number;
  statusChanges: number;
  errors: { listingNumber: string; message: string }[];
};

const CLOSED_MONTHS_BACK = 12;

function emptyResult(): SyncResult {
  return { fetched: 0, propertiesCreated: 0, propertiesUpdated: 0, listingsCreated: 0, listingsUpdated: 0, statusChanges: 0, errors: [] };
}

function mergeInto(target: SyncResult, part: SyncResult) {
  target.fetched += part.fetched;
  target.propertiesCreated += part.propertiesCreated;
  target.propertiesUpdated += part.propertiesUpdated;
  target.listingsCreated += part.listingsCreated;
  target.listingsUpdated += part.listingsUpdated;
  target.statusChanges += part.statusChanges;
  target.errors.push(...part.errors);
}

// One calendar month per window, most recent first — each request stays
// small enough to comfortably finish inside the serverless time limit even
// for a full-city scope, instead of one request trying to pull a year of
// closed sales (and everything else) in a single call.
function closedMonthWindows(monthsBack: number): { after: string; before: string }[] {
  const now = new Date();
  const windows: { after: string; before: string }[] = [];
  for (let i = 0; i < monthsBack; i++) {
    const before = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i + 1, 1));
    const after = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    windows.push({ after: after.toISOString(), before: before.toISOString() });
  }
  return windows;
}

function ago(iso: string) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  return hrs < 48 ? `${hrs} hr ago` : `${Math.round(hrs / 24)} days ago`;
}

export default function ResoSyncPanel({ configured, lastLiveSync }: { configured: boolean; lastLiveSync: string | null }) {
  const [status, setStatus] = useState<"idle" | "running" | "done" | "error">("idle");
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<SyncResult | null>(null);

  // Spark answers 429 "try again in a few minutes" when a request overlaps or
  // repeats a recent one, so wait and retry instead of failing the chunk.
  async function runChunk(body: Record<string, unknown>, attempt = 0): Promise<SyncResult> {
    try {
      return await runChunkOnce(body);
    } catch (err) {
      if (attempt < 3 && err instanceof Error && err.message.includes("429")) {
        await new Promise((r) => setTimeout(r, 20_000 * (attempt + 1)));
        return runChunk(body, attempt + 1);
      }
      throw err;
    }
  }

  async function runChunkOnce(body: Record<string, unknown>): Promise<SyncResult> {
    const res = await fetch("/api/integrations/reso/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) throw new Error(data?.error ?? `Sync request failed (${res.status})`);
    return data as SyncResult;
  }

  async function handleSync() {
    setStatus("running");
    setResult(null);
    const aggregate = emptyResult();

    // Split into several small requests instead of one giant one: Active/
    // Pending/Under-Contract first (bounded, fast), then Closed sales one
    // calendar month at a time. A broad scope (full cities, a year back)
    // is too much data for a single request to finish inside the
    // serverless time limit; chunking keeps each call fast and means one
    // slow or failed month doesn't lose the rest of the sync.
    try {
      for (const status of ["Active", "Active Under Contract", "Pending"]) {
        setMessage(`Syncing ${status} listings...`);
        try {
          mergeInto(aggregate, await runChunk({ statuses: [status] }));
        } catch (err) {
          aggregate.errors.push({ listingNumber: status, message: err instanceof Error ? err.message : String(err) });
        }
        setResult({ ...aggregate });
      }

      const windows = closedMonthWindows(CLOSED_MONTHS_BACK);
      for (let i = 0; i < windows.length; i++) {
        setMessage(`Syncing closed sales — month ${i + 1} of ${windows.length}...`);
        try {
          mergeInto(aggregate, await runChunk({ statuses: ["Closed"], closedAfter: windows[i].after, closedBefore: windows[i].before }));
        } catch (err) {
          aggregate.errors.push({ listingNumber: `closed-month-${i + 1}`, message: err instanceof Error ? err.message : String(err) });
        }
        setResult({ ...aggregate });
      }

      setStatus("done");
      setMessage(`Synced ${aggregate.fetched} listings — ${aggregate.propertiesCreated + aggregate.listingsCreated} new, ${aggregate.statusChanges} status change${aggregate.statusChanges === 1 ? "" : "s"}`);
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : String(err));
    }
  }

  const off = status === "running" || !configured;
  return (
    <div className={`${card} p-5 sm:p-6`}>
      <h2 className={`${cardTitle} mb-1`}>ARMLS RESO Web API</h2>
      <p className="mb-4 text-sm text-muted">
        Pulls Active, Under Contract, Pending, and Closed listings for all of ARMLS into Property &amp; Search — powers the Deal Search 70% rule ranking with real MLS data instead of an empty table. The manual Closed month-by-month backfill now covers the whole MLS and is very large.
      </p>

      <p className={`mb-4 text-sm ${lastLiveSync ? "text-emerald-700" : "text-amber-700"}`}>
        Live sync (every 10 min): {lastLiveSync ? `last ran ${ago(lastLiveSync)}` : "hasn't run yet"}. The button below is only for a manual full re-pull.
      </p>

      {!configured ? (
        <div className="mb-4 rounded-lg border border-amber-500/25 bg-amber-500/[0.07] px-3.5 py-3 text-xs leading-relaxed text-amber-800">
          Not configured yet. Add <code>RESO_ACCESS_TOKEN</code> (the non-expiring access token from ARMLS/Spark) to <code>.env.local</code> — never entered here. The Spark feed&apos;s OAuth key isn&apos;t needed for requests. Only set <code>RESO_API_URL</code> too if ARMLS gives you a different base URL than Spark&apos;s standard one.
        </div>
      ) : (
        <p className="mb-4 text-xs leading-relaxed text-muted">
          Uses <code>RESO_ACCESS_TOKEN</code> set as an environment variable — not entered here.
        </p>
      )}

      <button onClick={handleSync} disabled={status === "running" || !configured} className={`${btnPrimary} ${off ? "cursor-not-allowed" : ""}`}>
        {status === "running" ? "Syncing..." : "Sync MLS data"}
      </button>

      {message && <div className={`mt-3 text-sm ${status === "error" ? "text-red-700" : status === "done" ? "text-emerald-700" : "text-muted"}`}>{message}</div>}

      {result && result.errors.length > 0 && (
        <div className="mt-3 rounded-lg border border-amber-500/25 bg-amber-500/[0.07] px-3.5 py-3 text-xs leading-relaxed text-amber-800">
          {result.errors.length} listing{result.errors.length === 1 ? "" : "s"} failed to sync (first: {result.errors[0].listingNumber} — {result.errors[0].message})
        </div>
      )}
    </div>
  );
}
