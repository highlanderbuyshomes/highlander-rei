"use client";

// Title / escrow on Generate Offer: pick a saved title company from the menu (shown as a summary card you can edit),
// or add a new one and save it for next time. The fields always post, even while the summary card shows.
import { useState } from "react";
import { Building2, Mail, Pencil, Phone, Plus } from "lucide-react";
import type { TitlePreset } from "@/lib/offers/aar-values";
import { Dropdown } from "../../agreements/_ui/dropdown";

const FIELDS = [
  ["titleCompany", "Title company", "name", 2],
  ["titleOfficer", "Escrow officer", "officer", 2],
  ["titleStreet", "Street", "street", 2],
  ["titleCity", "City", "city", 1],
  ["titleState", "State", "state", 1],
  ["titleZip", "ZIP", "zip", 1],
  ["titlePhone", "Phone", "phone", 1],
  ["titleEmail", "Email", "email", 2],
] as const;

type Values = Record<(typeof FIELDS)[number][0], string>;
const EMPTY: Values = { titleCompany: "", titleOfficer: "", titleStreet: "", titleCity: "", titleState: "AZ", titleZip: "", titlePhone: "", titleEmail: "" };
const NEW = "__new";

const input = "h-9 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none placeholder:text-muted/70 focus:border-navy/40 focus:ring-4 focus:ring-navy/10";

const fromPreset = (p: TitlePreset): Values => Object.fromEntries(FIELDS.map(([name, , key]) => [name, p[key] || (key === "state" ? "AZ" : "")])) as Values;

export default function TitleFields({ presets, initial }: { presets: TitlePreset[]; initial?: Values }) {
  // An offer being edited opens on its saved company if it matches one; otherwise on its own fields.
  const match = initial ? presets.find((p) => p.name.trim().toLowerCase() === initial.titleCompany.trim().toLowerCase()) : undefined;
  const [picked, setPicked] = useState(match?.id ?? (initial?.titleCompany ? NEW : presets[0]?.id ?? NEW));
  const [values, setValues] = useState<Values>(initial ?? (presets[0] ? fromPreset(presets[0]) : EMPTY));
  const [editing, setEditing] = useState(picked === NEW);

  function pick(id: string) {
    setPicked(id);
    const p = presets.find((x) => x.id === id);
    setValues(p ? fromPreset(p) : EMPTY);
    setEditing(!p);
  }

  const address = [values.titleStreet, [values.titleCity, values.titleState].filter(Boolean).join(", "), values.titleZip].filter(Boolean).join(" ");

  return (
    <div className="flex flex-col gap-3">
      {presets.length > 0 && (
        <div className="sm:w-[360px]">
          <Dropdown
            label="Title company"
            value={picked}
            icon={<Building2 className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.8} />}
            options={[...presets.map((p) => ({ value: p.id, label: p.officer ? `${p.name} · ${p.officer}` : p.name })), { value: NEW, label: "+ New title company" }]}
            onChange={pick}
          />
        </div>
      )}

      {!editing && picked !== NEW && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-line bg-canvas/40 p-3.5">
          <div className="min-w-0 text-sm">
            <div className="font-semibold text-ink">{values.titleCompany}</div>
            {values.titleOfficer && <div className="text-muted">Escrow officer: {values.titleOfficer}</div>}
            {address && <div className="text-muted">{address}</div>}
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted">
              {values.titlePhone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{values.titlePhone}</span>}
              {values.titleEmail && <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" />{values.titleEmail}</span>}
            </div>
          </div>
          <button type="button" onClick={() => setEditing(true)} className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-ink hover:bg-white">
            <Pencil className="h-3.5 w-3.5" strokeWidth={1.8} />Edit for this offer
          </button>
        </div>
      )}

      <div className={editing || picked === NEW ? "flex flex-col gap-3" : "hidden"}>
        {picked === NEW && presets.length === 0 && (
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-muted"><Plus className="h-3.5 w-3.5" />New title company</div>
        )}
        <div className="grid gap-3 sm:grid-cols-4">
          {FIELDS.map(([name, label, , span]) => (
            <label key={name} className={`flex flex-col gap-1 ${span === 2 ? "sm:col-span-2" : ""}`}>
              <span className="text-xs font-medium text-muted">{label}</span>
              <input name={name} type={name === "titleEmail" ? "email" : "text"} value={values[name]} onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))} className={input} />
            </label>
          ))}
        </div>
        {picked === NEW && (
          <label className="inline-flex w-fit cursor-pointer items-center gap-2 text-sm text-ink">
            <input type="checkbox" name="saveTitle" defaultChecked className="h-4 w-4 accent-[var(--color-navy,#1f3a5f)]" />
            Save to my title companies
          </label>
        )}
      </div>
    </div>
  );
}
