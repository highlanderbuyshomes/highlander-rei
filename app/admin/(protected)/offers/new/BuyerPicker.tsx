"use client";

// Buyer on Generate Offer: pick who is buying as a card, and add a second buyer when two are on the offer.
// Posts buyerKind / buyer* for buyer 1 and buyer2Kind / buyer2* for buyer 2 (blank buyer2Kind = one buyer).
import { useState } from "react";
import { Check, PenLine, Plus, UserRound, X } from "lucide-react";

export type BuyerKind = "company" | "second" | "other";
export type OtherBuyer = { name?: string; email?: string; phone?: string; street?: string; city?: string; zip?: string };
type Entity = { person: string; entity: string };

const input = "h-9 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none placeholder:text-muted/70 focus:border-navy/40 focus:ring-4 focus:ring-navy/10";

function OtherFields({ prefix, initial }: { prefix: "buyer" | "buyer2"; initial?: OtherBuyer }) {
  const f = (name: string, label: string, value?: string, type = "text", wide = false) => (
    <label className={`flex flex-col gap-1 ${wide ? "sm:col-span-2" : ""}`}>
      <span className="text-xs font-medium text-muted">{label}</span>
      <input name={`${prefix}${name}`} type={type} defaultValue={value} className={input} />
    </label>
  );
  return (
    <div className="mt-3 grid gap-3 rounded-xl bg-canvas/60 p-3 sm:grid-cols-4">
      {f("Name", "Buyer name (person or company)", initial?.name, "text", true)}
      {f("Email", "Email", initial?.email, "email")}
      {f("Phone", "Phone", initial?.phone)}
      {f("Street", "Street", initial?.street, "text", true)}
      {f("City", "City", initial?.city)}
      {f("Zip", "ZIP", initial?.zip)}
    </div>
  );
}

function Choice({ name, value, on, onPick, title, sub, note }: { name: string; value: string; on: boolean; onPick: () => void; title: string; sub: string; note: string }) {
  return (
    <label className={`relative flex cursor-pointer flex-col gap-0.5 rounded-xl border p-3 pr-8 transition ${on ? "border-navy/50 bg-navy/[0.04] ring-4 ring-navy/10" : "border-line bg-white hover:border-navy/25"}`}>
      <input type="radio" name={name} value={value} checked={on} onChange={onPick} className="sr-only" />
      <span className="text-sm font-semibold text-ink">{title}</span>
      <span className="text-xs text-muted">{sub}</span>
      <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-muted">
        <PenLine className="h-3 w-3" strokeWidth={2} />
        {note}
      </span>
      {on && <Check className="absolute right-3 top-3 h-4 w-4 text-navy" strokeWidth={2.5} />}
    </label>
  );
}

function BuyerChoices({ prefix, label, kind, setKind, company, second, other }: {
  prefix: "buyer" | "buyer2"; label: string; kind: BuyerKind; setKind: (k: BuyerKind) => void; company: Entity & { autoSign: boolean }; second: Entity; other?: OtherBuyer;
}) {
  const name = `${prefix}Kind`;
  return (
    <div>
      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{label}</div>
      <div className="grid gap-2 sm:grid-cols-3">
        <Choice name={name} value="company" on={kind === "company"} onPick={() => setKind("company")} title={company.person || company.entity} sub={company.person ? company.entity : "Add your name in Settings"} note={company.autoSign ? "Signed for you" : "Signs in E-Sign"} />
        <Choice name={name} value="second" on={kind === "second"} onPick={() => setKind("second")} title={second.person || second.entity} sub={second.person ? second.entity : ""} note="Signs in E-Sign" />
        <label className={`relative flex cursor-pointer flex-col justify-center gap-0.5 rounded-xl border p-3 pr-8 transition ${kind === "other" ? "border-navy/50 bg-navy/[0.04] ring-4 ring-navy/10" : "border-dashed border-line bg-white hover:border-navy/25"}`}>
          <input type="radio" name={name} value="other" checked={kind === "other"} onChange={() => setKind("other")} className="sr-only" />
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink"><UserRound className="h-4 w-4 text-muted" strokeWidth={1.8} />Another buyer</span>
          <span className="text-xs text-muted">Signs in E-Sign</span>
          {kind === "other" && <Check className="absolute right-3 top-3 h-4 w-4 text-navy" strokeWidth={2.5} />}
        </label>
      </div>
      {kind === "other" && <OtherFields prefix={prefix} initial={other} />}
    </div>
  );
}

export default function BuyerPicker({ company, second, initial }: {
  company: Entity & { autoSign: boolean };
  second: Entity;
  initial: { kind: BuyerKind; other?: OtherBuyer; kind2: BuyerKind | ""; other2?: OtherBuyer };
}) {
  const [kind, setKind] = useState<BuyerKind>(initial.kind);
  const [kind2, setKind2] = useState<BuyerKind | "">(initial.kind2);
  return (
    <div className="flex flex-col gap-4">
      <BuyerChoices prefix="buyer" label={kind2 ? "Buyer 1" : "Buyer"} kind={kind} setKind={setKind} company={company} second={second} other={initial.other} />
      {kind2 ? (
        <div className="border-t border-line pt-4">
          <BuyerChoices prefix="buyer2" label="Buyer 2" kind={kind2} setKind={setKind2} company={company} second={second} other={initial.other2} />
          <button type="button" onClick={() => setKind2("")} className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink">
            <X className="h-3.5 w-3.5" strokeWidth={2} />Remove second buyer
          </button>
        </div>
      ) : (
        <>
          <input type="hidden" name="buyer2Kind" value="" />
          <button type="button" onClick={() => setKind2(kind === "second" ? "company" : "second")} className="inline-flex h-9 w-fit items-center gap-1.5 rounded-lg border border-dashed border-line px-3 text-sm font-medium text-ink hover:border-navy/30 hover:bg-canvas/60">
            <Plus className="h-4 w-4" strokeWidth={2} />Add a second buyer
          </button>
        </>
      )}
    </div>
  );
}
