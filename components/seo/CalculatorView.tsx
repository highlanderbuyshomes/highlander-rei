"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import AddressOfferForm from "@/components/AddressOfferForm";
import SellerLeadForm from "@/components/seo/SellerLeadForm";
import {
  CALCULATOR_DISCLAIMER,
  CALCULATOR_FAQS,
  calculateNetProceeds,
  DEFAULT_CALCULATOR_INPUTS,
  formatUsd,
  type CalculatorInputs,
  type CalculatorLang,
} from "@/lib/seo/calculator";
import { CASH_OFFER_FORM_ID } from "@/lib/seo/seller-pages";
import { CONTACT } from "@/lib/site/contact";

const COPY = {
  en: {
    eyebrow: "Arizona seller calculator",
    h1: "Cash offer vs. listing: estimated net proceeds",
    intro:
      "Compare a traditional Maricopa County listing with an illustrative cash sale. Edit the assumptions. The results are planning estimates, not an offer.",
    placeholder: "Enter your home address...",
    cta: "Get My Cash Offer",
    call: `Call ${CONTACT.phone}`,
    cashPage: "/sell/cash",
    cashLabel: "Request a cash offer",
    landing: "/sell/calculator",
    sourceSlug: "calculator",
    inputs: "Your Arizona assumptions",
    results: "Side-by-side estimate",
    listing: "Traditional listing",
    cash: "Cash sale",
    net: "Estimated net proceeds",
    timeline: "Estimated timeline",
    days: "days",
    salePrice: "Sale price / offer",
    repairs: "Repairs paid by seller",
    commission: "Agent commissions",
    closing: "Title, escrow, and seller closing costs",
    concessions: "Buyer concessions",
    holding: "Holding costs",
    difference: "Cash net minus listing net",
    reset: "Reset Maricopa defaults",
    faq: "Calculator questions",
    otherLang: "Ver en español",
    otherHref: "/es/calculadora-vender-casa",
    fields: {
      homeValue: "Estimated home value / ARV",
      repairs: "Estimated repairs needed",
      commissionPct: "Agent commission (%)",
      listingClosingPct: "Seller closing costs (%)",
      listingClosingFixed: "Maricopa title / escrow fixed costs",
      buyerConcessionsPct: "Buyer concessions (%)",
      monthlyHolding: "Monthly holding costs",
      monthsOnMarket: "Months on market",
      cashOffer: "Illustrative cash offer",
      cashSellerClosing: "Cash-sale seller closing costs",
      cashDays: "Cash closing days",
    },
    help: {
      homeValue: "Use a realistic as-is or after-repair value for your Arizona house.",
      repairs: "Roof, AC, pool, flooring, and other work a listing buyer may expect.",
      commissionPct: "Typical listing commission in the Phoenix metro is often around 5–6%.",
      listingClosingPct: "Seller share of title, escrow, and related Arizona closing items.",
      listingClosingFixed: "A flat illustration for Maricopa County title and escrow fees.",
      buyerConcessionsPct: "Credits a listing buyer may request after inspection.",
      monthlyHolding: "Mortgage, taxes, insurance, HOA, utilities, and yard or pool care.",
      monthsOnMarket: "How long the house may sit before a listing contract.",
      cashOffer: "Edit this to the cash number you want to compare. It is not our offer.",
      cashSellerClosing: "Highlander cash sales typically charge the seller $0 in closing costs.",
      cashDays: "Cash closings in Arizona often land in 7–21 days when title is clear.",
    },
  },
  es: {
    eyebrow: "Calculadora para vendedores en Arizona",
    h1: "Oferta en efectivo vs. listado: neto estimado",
    intro:
      "Compara un listado tradicional en el Condado de Maricopa con una venta ilustrativa en efectivo. Edita los supuestos. Los resultados son estimados, no una oferta.",
    placeholder: "Ingresa la dirección de tu casa...",
    cta: "Quiero mi oferta",
    call: `Llama al ${CONTACT.phone}`,
    cashPage: "/es/oferta-en-efectivo",
    cashLabel: "Pedir una oferta en efectivo",
    landing: "/es/calculadora-vender-casa",
    sourceSlug: "es-calculadora-vender-casa",
    inputs: "Tus supuestos de Arizona",
    results: "Estimado lado a lado",
    listing: "Listado tradicional",
    cash: "Venta en efectivo",
    net: "Neto estimado",
    timeline: "Plazo estimado",
    days: "días",
    salePrice: "Precio de venta / oferta",
    repairs: "Reparaciones que paga el vendedor",
    commission: "Comisiones de agente",
    closing: "Título, escrow y costos de cierre",
    concessions: "Concesiones al comprador",
    holding: "Costos de mantener la casa",
    difference: "Neto en efectivo menos neto del listado",
    reset: "Restablecer valores de Maricopa",
    faq: "Preguntas sobre la calculadora",
    otherLang: "View in English",
    otherHref: "/sell/calculator",
    fields: {
      homeValue: "Valor estimado / ARV",
      repairs: "Reparaciones estimadas",
      commissionPct: "Comisión de agente (%)",
      listingClosingPct: "Costos de cierre del vendedor (%)",
      listingClosingFixed: "Costos fijos de título / escrow en Maricopa",
      buyerConcessionsPct: "Concesiones al comprador (%)",
      monthlyHolding: "Costo mensual de mantener la casa",
      monthsOnMarket: "Meses en el mercado",
      cashOffer: "Oferta ilustrativa en efectivo",
      cashSellerClosing: "Costos de cierre del vendedor en efectivo",
      cashDays: "Días para cerrar en efectivo",
    },
    help: {
      homeValue: "Usa un valor realista de tu casa en Arizona, tal como está o después de reparar.",
      repairs: "Techo, aire, alberca, pisos y otro trabajo que un comprador de listado puede pedir.",
      commissionPct: "La comisión de listado en el metro de Phoenix suele estar cerca de 5–6%.",
      listingClosingPct: "Parte del vendedor en título, escrow y otros costos de cierre en Arizona.",
      listingClosingFixed: "Un estimado fijo de título y escrow en el Condado de Maricopa.",
      buyerConcessionsPct: "Créditos que un comprador de listado puede pedir después de la inspección.",
      monthlyHolding: "Hipoteca, impuestos, seguro, HOA, servicios y cuidado del patio o alberca.",
      monthsOnMarket: "Cuánto tiempo puede estar la casa antes de un contrato de listado.",
      cashOffer: "Edita este número en efectivo para comparar. No es nuestra oferta.",
      cashSellerClosing: "En una venta en efectivo a Highlander, el vendedor suele pagar $0 de cierre.",
      cashDays: "Los cierres en efectivo en Arizona suelen caer entre 7 y 21 días si el título está limpio.",
    },
  },
} as const;

const FIELD_ORDER: (keyof CalculatorInputs)[] = [
  "homeValue",
  "repairs",
  "commissionPct",
  "listingClosingPct",
  "listingClosingFixed",
  "buyerConcessionsPct",
  "monthlyHolding",
  "monthsOnMarket",
  "cashOffer",
  "cashSellerClosing",
  "cashDays",
];

export default function CalculatorView({ lang }: { lang: CalculatorLang }) {
  const copy = COPY[lang];
  const faqs = CALCULATOR_FAQS[lang];
  const [inputs, setInputs] = useState<CalculatorInputs>(DEFAULT_CALCULATOR_INPUTS);
  const result = useMemo(() => calculateNetProceeds(inputs), [inputs]);

  function update(key: keyof CalculatorInputs, value: string) {
    const parsed = value === "" ? 0 : Number(value);
    setInputs((current) => ({ ...current, [key]: parsed }));
  }

  return (
    <>
      <style>{`
        .calc-hero { background: var(--near-black); padding: 56px 48px 64px; }
        .calc-wrap { max-width: 1040px; margin: 0 auto; }
        .calc-section { padding: 64px 48px; }
        .calc-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr); gap: 28px; align-items: start; }
        .calc-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
        .calc-results { min-height: 640px; }
        .calc-compare { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
        @media (max-width: 900px) {
          .calc-hero, .calc-section { padding-left: 24px; padding-right: 24px; }
          .calc-grid, .calc-fields, .calc-compare { grid-template-columns: 1fr; }
          .calc-results { min-height: 720px; }
        }
        @media (max-width: 600px) {
          .calc-hero { padding: 28px 16px 32px; }
          .calc-section { padding: 48px 16px; }
        }
      `}</style>

      <section className="calc-hero">
        <div className="calc-wrap">
          <div style={{ fontSize: "12px", color: "rgba(255,255,255,0.78)", marginBottom: "12px" }}>
            <Link href="/" style={{ color: "inherit", textDecoration: "underline" }}>{lang === "es" ? "Inicio" : "Home"}</Link>
            {" / "}
            <Link href={lang === "es" ? "/es/vender-casa-rapido-arizona" : "/sell"} style={{ color: "inherit", textDecoration: "underline" }}>
              {lang === "es" ? "Vender" : "Sell"}
            </Link>
            {" / "}
            <span style={{ color: "rgba(255,255,255,0.92)" }}>{copy.eyebrow}</span>
          </div>
          <span className="section-label" style={{ color: "var(--brand-mint)" }}>{copy.eyebrow}</span>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(32px, 5.5vw, 56px)", color: "var(--white)", letterSpacing: "1.2px", lineHeight: 1.05, textTransform: "uppercase", marginBottom: "16px" }}>
            {copy.h1}
          </h1>
          <p style={{ fontSize: "16px", color: "rgba(255,255,255,0.82)", lineHeight: 1.8, marginBottom: "20px", maxWidth: "720px" }}>{copy.intro}</p>
          <AddressOfferForm placeholder={copy.placeholder} cta={copy.cta} landing={copy.landing} sourceSlug={copy.sourceSlug} formId={CASH_OFFER_FORM_ID} />
          <div style={{ marginTop: "16px", display: "flex", flexWrap: "wrap", gap: "10px" }}>
            <a href={CONTACT.phoneHref} className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>{copy.call}</a>
            <Link href={copy.cashPage} className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>{copy.cashLabel}</Link>
            <Link href={copy.otherHref} className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>{copy.otherLang}</Link>
          </div>
        </div>
      </section>

      <section className="calc-section" style={{ background: "var(--white)" }}>
        <div className="calc-wrap calc-grid">
          <form className="calc-fields" onSubmit={(event) => event.preventDefault()} aria-labelledby="calculator-inputs-heading">
            <h2 id="calculator-inputs-heading" style={{ gridColumn: "1 / -1", fontFamily: "var(--font-display)", fontSize: "28px", letterSpacing: "0.8px", textTransform: "uppercase", margin: 0 }}>
              {copy.inputs}
            </h2>
            {FIELD_ORDER.map((key) => (
              <div key={key} className="form-field" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor={`calc-${key}`}>{copy.fields[key]}</label>
                <input
                  id={`calc-${key}`}
                  name={key}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step={key.endsWith("Pct") || key === "monthsOnMarket" || key === "cashDays" ? "0.1" : "1"}
                  value={inputs[key]}
                  onChange={(event) => update(key, event.target.value)}
                  className="form-input"
                  aria-describedby={`calc-${key}-help`}
                  style={{ minHeight: "46px" }}
                />
                <p id={`calc-${key}-help`} style={{ fontSize: "12px", color: "var(--muted)", lineHeight: 1.5, margin: "6px 0 0", minHeight: "36px" }}>
                  {copy.help[key]}
                </p>
              </div>
            ))}
            <div style={{ gridColumn: "1 / -1" }}>
              <button type="button" className="btn-blue" onClick={() => setInputs(DEFAULT_CALCULATOR_INPUTS)} style={{ minHeight: "44px" }}>
                {copy.reset}
              </button>
            </div>
          </form>

          <div className="calc-results" aria-live="polite">
            <h2 style={{ fontFamily: "var(--font-display)", fontSize: "28px", letterSpacing: "0.8px", textTransform: "uppercase", marginBottom: "16px" }}>{copy.results}</h2>
            <div className="calc-compare">
              <article style={{ background: "var(--off-white)", border: "1px solid var(--border-light)", borderRadius: "var(--radius)", padding: "20px 18px", minHeight: "420px" }}>
                <h3 style={{ fontFamily: "var(--font-display)", fontSize: "22px", textTransform: "uppercase", marginBottom: "12px" }}>{copy.listing}</h3>
                <dl style={{ display: "grid", gap: "8px", margin: 0 }}>
                  <Row label={copy.salePrice} value={formatUsd(result.listingSalePrice, lang)} />
                  <Row label={copy.repairs} value={formatUsd(result.listingRepairs, lang)} />
                  <Row label={copy.commission} value={formatUsd(result.listingCommission, lang)} />
                  <Row label={copy.closing} value={formatUsd(result.listingClosing, lang)} />
                  <Row label={copy.concessions} value={formatUsd(result.listingConcessions, lang)} />
                  <Row label={copy.holding} value={formatUsd(result.listingHolding, lang)} />
                </dl>
                <p style={{ marginTop: "16px", fontSize: "13px", color: "var(--muted)" }}>{copy.net}</p>
                <p style={{ fontFamily: "var(--font-display)", fontSize: "32px", margin: "4px 0 10px" }}>{formatUsd(result.listingNet, lang)}</p>
                <p style={{ fontSize: "13px", color: "var(--mid)" }}>{copy.timeline}: {result.listingDays} {copy.days}</p>
              </article>
              <article style={{ background: "var(--blue-light)", border: "1px solid var(--blue-border)", borderRadius: "var(--radius)", padding: "20px 18px", minHeight: "420px" }}>
                <h3 style={{ fontFamily: "var(--font-display)", fontSize: "22px", textTransform: "uppercase", marginBottom: "12px" }}>{copy.cash}</h3>
                <dl style={{ display: "grid", gap: "8px", margin: 0 }}>
                  <Row label={copy.salePrice} value={formatUsd(result.cashOffer, lang)} />
                  <Row label={copy.closing} value={formatUsd(result.cashClosing, lang)} />
                  <Row label={copy.holding} value={formatUsd(result.cashHolding, lang)} />
                </dl>
                <p style={{ marginTop: "16px", fontSize: "13px", color: "var(--muted)" }}>{copy.net}</p>
                <p style={{ fontFamily: "var(--font-display)", fontSize: "32px", margin: "4px 0 10px", color: "var(--blue)" }}>{formatUsd(result.cashNet, lang)}</p>
                <p style={{ fontSize: "13px", color: "var(--mid)" }}>{copy.timeline}: {result.cashDays} {copy.days}</p>
              </article>
            </div>
            <p style={{ marginTop: "16px", fontSize: "15px", color: "var(--near-black)" }}>
              {copy.difference}: <strong>{formatUsd(result.netDifference, lang)}</strong>
            </p>
            <p style={{ marginTop: "12px", fontSize: "13.5px", color: "var(--mid)", lineHeight: 1.8, background: "var(--off-white)", border: "1px solid var(--border-light)", borderRadius: "var(--radius)", padding: "14px 16px" }}>
              {CALCULATOR_DISCLAIMER[lang]}
            </p>
          </div>
        </div>
      </section>

      <section className="calc-section" style={{ background: "var(--off-white)", borderTop: "1px solid var(--border-light)" }}>
        <div className="calc-wrap" style={{ maxWidth: "760px" }}>
          <span className="section-label">{copy.faq}</span>
          {faqs.map((item, index) => (
            <div key={item.q} style={{ padding: "20px 0", borderBottom: index < faqs.length - 1 ? "1px solid var(--border-light)" : "none" }}>
              <h3 style={{ fontSize: "16px", fontWeight: 700, marginBottom: "8px" }}>{item.q}</h3>
              <p style={{ fontSize: "14px", color: "var(--mid)", lineHeight: 1.8 }}>{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="calc-section" style={{ background: "var(--near-black)" }}>
        <div className="calc-wrap" style={{ maxWidth: "720px" }}>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(28px, 4vw, 44px)", color: "var(--white)", letterSpacing: "1.2px", textTransform: "uppercase", marginBottom: "12px" }}>
            {lang === "es" ? "Pide un número real para tu casa" : "Get a real number for your house"}
          </h2>
          <p style={{ fontSize: "15px", color: "rgba(255,255,255,0.82)", lineHeight: 1.8, marginBottom: "18px" }}>
            {lang === "es"
              ? "La calculadora es un estimado. Una oferta real depende de la dirección, la condición y el título en Arizona."
              : "The calculator is an estimate. A real offer depends on the Arizona address, condition, and title."}
          </p>
          <SellerLeadForm landing={copy.landing} sourceSlug={copy.sourceSlug} forceLang={lang} />
        </div>
      </section>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", fontSize: "13.5px", color: "var(--mid)" }}>
      <dt>{label}</dt>
      <dd style={{ margin: 0, fontWeight: 700, color: "var(--near-black)" }}>{value}</dd>
    </div>
  );
}
