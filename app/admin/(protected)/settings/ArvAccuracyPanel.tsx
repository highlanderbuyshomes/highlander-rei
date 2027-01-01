import type { ArvAccuracySummary, ErrorStats } from "@/lib/search/backtest";
import { addArvSample, deleteArvSample, runArvAccuracy } from "./actions";
import RunButton from "./RunButton";
import { btnPrimary, card as baseCard, cardTitle, field, fieldLabel } from "../_ui/look";

const card = `${baseCard} mb-4 p-5 sm:p-6`;
const heading = cardTitle;
const muted = "text-xs text-muted";
const th = "border-b border-line px-2 py-2 text-left text-[11px] font-medium uppercase tracking-wide text-muted";
const td = "border-b border-line px-2 py-2 text-sm text-ink";
const input = field;
const label = fieldLabel;

const money = (v: number | null) => (v == null ? "—" : v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }));
const pct = (v: number) => Math.round(v * 10) / 10;
const miss = (s: ErrorStats | null | undefined) => (s ? `${pct(s.medianMiss)}% · ±${pct(s.p70)}%` : "—");
const signed = (v: number | null) => (v == null ? "—" : `${v > 0 ? "+" : ""}${v}%`);

type Sample = { id: string; address: string; zip: string; status: string; condition: string; price: number; priceHigh: number | null; note: string | null };

export default function ArvAccuracyPanel({ run, samples }: { run: { createdAt: Date; summary: ArvAccuracySummary } | null; samples: Sample[] }) {
  const s = run?.summary;
  const bySample = new Map(s?.samples.map((r) => [r.id, r]));
  return <>
    <div className={card}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className={heading}>ARV accuracy</h2>
          <div className={muted}>{run ? `Last run ${run.createdAt.toLocaleString("en-US", { timeZone: "America/Phoenix", dateStyle: "medium", timeStyle: "short" })} · weekly` : "Not run yet"}</div>
        </div>
        <form action={runArvAccuracy}><RunButton /></form>
      </div>
      {s && <>
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          {([["ARV", s.arv, "flip resales"], ["Clean as-is", s.asIs, "clean sales"]] as const).map(([name, part, what]) => (
            <div key={name} className="rounded-lg border border-line bg-canvas/60 p-3.5">
              <div className={label}>{name} · median miss</div>
              <div className="text-2xl font-semibold tabular-nums text-ink">{part.overall ? `${part.overall.medianMiss}%` : "—"}</div>
              <div className={muted}>{part.overall ? `${part.overall.within10}% within 10% · ${part.overall.n.toLocaleString()} ${what} · ${part.insideRangePct}% inside ± range` : ""}</div>
            </div>
          ))}
        </div>
        <div className="overflow-x-auto"><table className="w-full border-collapse">
          <thead><tr><th className={th}>Value</th><th className={th}>ARV miss · range</th><th className={th}>As-is miss · range</th></tr></thead>
          <tbody>{(["<300k", "300-450k", "450-700k", "700k+"] as const).map((t) => (
            <tr key={t}><td className={td}>{t}</td><td className={td}>{miss(s.arv.tiers[t])}</td><td className={td}>{miss(s.asIs.tiers[t])}</td></tr>
          ))}</tbody>
        </table></div>
        <div className={`${muted} mt-3`} title="Accepted offers, price unknown until close — context only, never counted or used to tune">
          Pending flips (supporting, not counted): ARV {signed(s.pending.under700?.bias ?? null)} vs asking under $700k ({s.pending.under700?.n ?? 0}), {signed(s.pending.over700?.bias ?? null)} at $700k+ ({s.pending.over700?.n ?? 0})
        </div>
      </>}
    </div>

    <div className={card}>
      <h2 className={`${heading} mb-1`}>Samples</h2>
      <div className={`${muted} mb-3`}>Remodeled → ARV · clean → as-is · pending = supporting only</div>
      <div className="mb-5 overflow-x-auto"><table className="w-full border-collapse">
        <thead><tr><th className={th}>Property</th><th className={th}>Actual</th><th className={th}>Ours</th><th className={th}>Miss</th><th className={th} /></tr></thead>
        <tbody>{samples.map((x) => {
          const r = bySample.get(x.id);
          const pending = x.status === "pending";
          return <tr key={x.id} className={pending ? "italic text-muted" : undefined}>
            <td className={td} title={x.note ?? undefined}>{x.address}, {x.zip}<div className={muted}>{x.condition === "clean" ? "Clean" : "Remodeled"}{pending ? " · pending (supporting)" : ""}</div></td>
            <td className={td}>{money(x.price)}{x.priceHigh ? `–${money(x.priceHigh)}` : ""}</td>
            <td className={td}>{r ? `${money(r.estimate)}${r.rangePct ? ` ±${r.rangePct}%` : ""}` : "next run"}</td>
            <td className={td}>{r ? signed(r.missPct) : "—"}</td>
            <td className={td}><form action={deleteArvSample}><input type="hidden" name="id" value={x.id} /><button type="submit" aria-label={`Remove ${x.address}`} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-red-50 hover:text-red-600">×</button></form></td>
          </tr>;
        })}</tbody>
      </table></div>
      <form action={addArvSample} className="grid grid-cols-[2fr_1fr] gap-2.5">
        <div><label className={label}>Street address</label><input name="address" required placeholder="4241 N 82nd Dr" className={input} /></div>
        <div><label className={label}>ZIP</label><input name="zip" required inputMode="numeric" pattern="\d{5}" className={input} /></div>
        <div className="grid grid-cols-2 gap-2.5">
          <div><label className={label}>Price</label><input name="price" required inputMode="numeric" className={input} /></div>
          <div><label className={label}>To (offer range)</label><input name="priceHigh" inputMode="numeric" className={input} /></div>
        </div>
        <div><label className={label}>Date</label><input name="date" type="date" className={input} /></div>
        <div className="grid grid-cols-2 gap-2.5">
          <div><label className={label}>Status</label><select name="status" className={input}><option value="sold">Sold</option><option value="pending">Pending</option></select></div>
          <div><label className={label}>Condition</label><select name="condition" className={input}><option value="remodeled">Remodeled</option><option value="clean">Clean</option></select></div>
        </div>
        <div><label className={label}>Note</label><input name="note" className={input} /></div>
        <div className="col-span-full flex justify-end pt-1"><button type="submit" className={btnPrimary}>Add sample</button></div>
      </form>
    </div>
  </>;
}
