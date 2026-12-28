"use client";

import type { PermissionRecord } from "@/lib/fb-deals/model";
import { phone as fmtPhone } from "@/lib/hub/format";
import { btnSecondary, card, pill, th } from "../../_ui/look";

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
const KIND = { asked: "We asked", reply: "Agent replied", marked: "Marked in Highlander", override: "Overridden" } as const;

function csv(rows: PermissionRecord[]) {
  const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const head = ["When", "What", "MLS #", "Property", "Agent", "Agent phone", "From", "To", "Message", "Answer", "By"];
  const body = rows.map((r) => [r.at, KIND[r.kind], r.mlsNumber, r.address, r.agentName, r.agentPhone, r.from, r.to, r.text, r.answer ?? "", r.by ?? ""].map((v) => cell(String(v))).join(","));
  return [head.join(","), ...body].join("\n");
}

/** Every permission text we sent a listing agent and every answer, kept for the records. */
export function PermissionRecords({ records }: { records: PermissionRecord[] }) {
  return (
    <div className={`${card} overflow-x-auto`}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div>
          <div className="text-sm font-semibold text-ink">Agent permission record</div>
          <div className="text-xs text-muted">Every ask and answer, word for word. Kept even when a deal is removed.</div>
        </div>
        <button
          type="button"
          className={btnSecondary}
          disabled={!records.length}
          onClick={() => {
            const a = document.createElement("a");
            a.href = URL.createObjectURL(new Blob([csv(records)], { type: "text/csv" }));
            a.download = `agent-permissions-${new Date().toISOString().slice(0, 10)}.csv`;
            a.click();
            URL.revokeObjectURL(a.href);
          }}
        >
          Download CSV
        </button>
      </div>
      {records.length === 0 ? (
        <p className="px-6 py-14 text-center text-sm text-muted">No permission texts yet. They show up here as soon as one goes out.</p>
      ) : (
        <table className="w-full min-w-[960px] text-sm">
          <thead>
            <tr className="border-b border-line">
              {["When", "Property", "Agent", "What", "Message", "Answer"].map((h) => (
                <th key={h} className={`${th} px-4 py-2.5 text-left`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {records.map((r) => (
              <tr key={r.id} className="border-b border-line align-top last:border-0">
                <td className="whitespace-nowrap px-4 py-3 text-ink/80">{when(r.at)}</td>
                <td className="px-4 py-3">
                  <div className="text-ink">{r.address}</div>
                  <div className="text-xs text-muted">MLS {r.mlsNumber}</div>
                </td>
                <td className="px-4 py-3">
                  <div className="text-ink">{r.agentName}</div>
                  {r.agentPhone && <div className="text-xs text-muted">{fmtPhone(r.agentPhone)}</div>}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-ink/80">
                  {KIND[r.kind]}
                  {r.kind === "asked" && r.from && <div className="text-xs text-muted">from {fmtPhone(r.from)}</div>}
                  {r.kind === "marked" && r.by && <div className="text-xs text-muted">by {r.by}</div>}
                </td>
                <td className="max-w-[380px] px-4 py-3 leading-relaxed text-ink/85">{r.text}</td>
                <td className="px-4 py-3">{r.answer ? <span className={pill(r.answer === "yes" ? "green" : r.answer === "no" ? "red" : "amber")}>{r.answer === "unclear" ? "Unclear" : r.answer === "yes" ? "Yes" : "No"}</span> : <span className="text-muted">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
