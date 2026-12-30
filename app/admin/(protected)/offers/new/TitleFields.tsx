"use client";

// Title / escrow on Submit an Offer: pick a saved company to fill the fields, or type a new one and save it.
import { useState } from "react";
import type { TitlePreset } from "@/lib/offers/aar-values";
import styles from "../offers.module.css";

const FIELDS = [
  ["titleCompany", "Title company", "name"],
  ["titleOfficer", "Escrow officer", "officer"],
  ["titleStreet", "Street", "street"],
  ["titleCity", "City", "city"],
  ["titleState", "State", "state"],
  ["titleZip", "ZIP", "zip"],
  ["titlePhone", "Phone", "phone"],
  ["titleEmail", "Email", "email"],
] as const;

type Values = Record<(typeof FIELDS)[number][0], string>;
const EMPTY: Values = { titleCompany: "", titleOfficer: "", titleStreet: "", titleCity: "", titleState: "AZ", titleZip: "", titlePhone: "", titleEmail: "" };

export default function TitleFields({ presets, initial }: { presets: TitlePreset[]; initial?: Values }) {
  const [picked, setPicked] = useState("");
  const [values, setValues] = useState<Values>(initial ?? EMPTY);

  function pick(id: string) {
    setPicked(id);
    const p = presets.find((x) => x.id === id);
    setValues(p ? Object.fromEntries(FIELDS.map(([name, , key]) => [name, p[key] || (key === "state" ? "AZ" : "")])) as Values : EMPTY);
  }

  return (
    <>
      <div className={styles.offerGrid}>
        {presets.length > 0 && (
          <label className={`${styles.offerField} ${styles.offerWide}`}>
            <span>Saved title company</span>
            <select value={picked} onChange={(e) => pick(e.target.value)}>
              <option value="">New title company</option>
              {presets.map((p) => <option key={p.id} value={p.id}>{p.name}{p.officer ? ` · ${p.officer}` : ""}</option>)}
            </select>
          </label>
        )}
        {presets.length > 0 && <span className={styles.offerWide} aria-hidden />}
        {FIELDS.map(([name, label]) => (
          <label key={name} className={styles.offerField}>
            <span>{label}</span>
            <input name={name} type={name === "titleEmail" ? "email" : "text"} value={values[name]} onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))} />
          </label>
        ))}
      </div>
      {!picked && (
        <div className={styles.offerChecks}>
          <label>
            <input type="checkbox" name="saveTitle" />
            <span>Save to my title companies</span>
          </label>
        </div>
      )}
    </>
  );
}
