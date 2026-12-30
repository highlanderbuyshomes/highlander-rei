"use client";

// Property & addenda (1f) on Generate Offer. Year built and HOA come from the MLS and county; the addenda they require
// (H.O.A., lead-based paint, on-site wastewater) show as locked, and the rest are toggles.
import { useState } from "react";
import { Check, Lock } from "lucide-react";

type Era = "" | "1978plus" | "pre1978";
type Hoa = "" | "yes" | "no";

const input = "h-9 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none placeholder:text-muted/70 focus:border-navy/40 focus:ring-4 focus:ring-navy/10";

function Toggle<T extends string>({ name, value, onChange, options }: { name: string; value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="inline-flex h-9 rounded-lg bg-canvas p-0.5" role="radiogroup">
      <input type="hidden" name={name} value={value} />
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`rounded-md px-3 text-sm font-medium transition ${value === v ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export default function PropertyAddenda({ addenda, initial, fromMls }: {
  /** [key, label] for every 1f addendum. */
  addenda: [string, string][];
  initial: { yearBuilt: number | null; era: Era; hoa: Hoa; septic: boolean; chosen: string[]; other: string };
  /** Which values came from the listing, to say so. */
  fromMls: { yearBuilt: boolean; hoa: boolean };
}) {
  const [year, setYear] = useState(initial.yearBuilt ? String(initial.yearBuilt) : "");
  const [era, setEra] = useState<Era>(initial.era);
  const [hoa, setHoa] = useState<Hoa>(initial.hoa);
  const [chosen, setChosen] = useState<string[]>(initial.chosen);

  const required = new Set<string>([...(hoa === "yes" ? ["hoa"] : []), ...(era === "pre1978" ? ["lead_paint"] : []), ...(initial.septic ? ["wastewater"] : [])]);
  const why: Record<string, string> = { hoa: "HOA", lead_paint: "Built before 1978", wastewater: "Septic" };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-[140px_auto_auto] sm:items-end">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted">Year built{fromMls.yearBuilt && <em className="ml-1 not-italic text-muted/70">· from records</em>}</span>
          <input
            name="yearBuilt"
            type="number"
            inputMode="numeric"
            value={year}
            placeholder="1985"
            onChange={(e) => {
              setYear(e.target.value);
              const y = Number(e.target.value);
              if (y > 1800) setEra(y < 1978 ? "pre1978" : "1978plus");
            }}
            className={input}
          />
        </label>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted">Built</span>
          <Toggle name="builtEra" value={era} onChange={setEra} options={[["1978plus", "1978 or newer"], ["pre1978", "Before 1978"]]} />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted">HOA{fromMls.hoa && <em className="ml-1 not-italic text-muted/70">· from MLS</em>}</span>
          <Toggle name="hoa" value={hoa} onChange={setHoa} options={[["no", "No HOA"], ["yes", "HOA"]]} />
        </div>
      </div>

      <div>
        <div className="mb-2 text-xs font-medium text-muted">Addenda</div>
        <div className="flex flex-wrap gap-2">
          {addenda.map(([key, label]) => {
            const locked = required.has(key);
            const on = locked || chosen.includes(key);
            // H.O.A. and lead-based paint are added when building the packet; only the others post.
            const posts = key !== "hoa" && key !== "lead_paint";
            if (!posts) {
              // H.O.A. and lead-based paint follow the HOA and Built answers above.
              return (
                <button
                  key={key}
                  type="button"
                  title={on ? `Required: ${why[key]}` : `Mark ${key === "hoa" ? "HOA" : "built before 1978"}`}
                  onClick={() => (key === "hoa" ? setHoa(on ? "no" : "yes") : setEra(on ? "1978plus" : "pre1978"))}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm transition ${on ? "border-navy/40 bg-navy/[0.06] font-medium text-navy" : "border-line bg-white text-ink hover:border-navy/25"}`}
                >
                  {on && <Lock className="h-3 w-3" strokeWidth={2.2} />}
                  {label}
                  {on && <span className="text-[11px] font-normal text-navy/70">· required</span>}
                </button>
              );
            }
            return (
              <label
                key={key}
                title={locked ? `Required: ${why[key]}` : undefined}
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-sm transition ${
                  on ? "border-navy/40 bg-navy/[0.06] font-medium text-navy" : "border-line bg-white text-ink hover:border-navy/25"
                } ${locked ? "cursor-default" : ""}`}
              >
                {(
                  <input
                    type="checkbox"
                    name="addenda"
                    value={key}
                    checked={on}
                    onChange={(e) => !locked && setChosen((c) => (e.target.checked ? [...c, key] : c.filter((k) => k !== key)))}
                    className="sr-only"
                  />
                )}
                {locked ? <Lock className="h-3 w-3" strokeWidth={2.2} /> : on ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : null}
                {label}
                {locked && <span className="text-[11px] font-normal text-navy/70">· required</span>}
              </label>
            );
          })}
        </div>
      </div>

      <label className="flex flex-col gap-1 sm:max-w-md">
        <span className="text-xs font-medium text-muted">Other addendum</span>
        <input name="addendaOther" defaultValue={initial.other} placeholder="Name of any other addendum" className={input} />
      </label>
    </div>
  );
}
