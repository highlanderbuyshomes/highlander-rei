"use client";

import Link from "next/link";
import AddressOfferForm from "@/components/AddressOfferForm";
import SellerLeadForm from "@/components/seo/SellerLeadForm";
import { CASH_OFFER_FORM_ID } from "@/lib/seo/seller-pages";
import { CONTACT } from "@/lib/site/contact";

const STATS = [
  { val: "24 hrs", label: "Tiempo de oferta" },
  { val: "7 días", label: "Cierre más rápido" },
  { val: "14–21", label: "Cierre típico" },
  { val: "$0", label: "Comisiones o reparaciones" },
];

const STEPS = [
  { n: "01", title: "Cuéntanos sobre tu casa", body: "Ingresa tu dirección y responde unas preguntas rápidas. Sin compromiso. Toma menos de 3 minutos." },
  { n: "02", title: "Recibe tu oferta", body: "Revisamos la propiedad y te enviamos una oferta justa en efectivo, sin obligación, normalmente en 24 horas." },
  { n: "03", title: "Cierra cuando quieras", body: "Tú eliges la fecha. En algunos casos se puede cerrar en 7 días. La mayoría cierra en 14–21 días." },
];

const FAQS = [
  { q: "¿Cómo determinan la oferta en efectivo?", a: "Revisamos ventas comparables recientes en tu área de Arizona, las condiciones del mercado y el estado de la casa. El objetivo es una oferta justa, sin el costo y el tiempo de reparar y listar." },
  { q: "¿La oferta realmente no tiene comisiones?", a: "Sí. En una venta directa a Highlander no hay comisión de listado. El número que ofrecemos es el número que recibes, si el título está limpio." },
  { q: "¿Qué pasa si la casa necesita reparaciones mayores?", a: "Compramos casas tal como están, incluyendo problemas de techo, aire acondicionado, cimentación, fuego o agua. No tienes que reparar antes de pedir la oferta." },
  { q: "¿Qué tan rápido pueden cerrar?", a: "En algunos casos podemos cerrar en 7 días. La mayoría de las transacciones cierran en 14–21 días, según el título y tu agenda." },
  { q: "¿Atienden todo Arizona?", a: "Compramos en el metro de Phoenix, el Condado de Maricopa, el West Valley, el East Valley y Tucson." },
];

export default function SpanishCashView() {
  return (
    <>
      <section style={{ background: "var(--near-black)", position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: "3px", background: "var(--blue)" }} />
        <div className="section cash-hero" style={{ paddingBottom: "80px", position: "relative", zIndex: 1 }}>
          <Link href="/es/vender-casa-rapido-arizona" style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12px", color: "rgba(255,255,255,0.78)", textDecoration: "underline", marginBottom: "18px" }}>
            ← Volver a vender en Arizona
          </Link>
          <span className="section-label" style={{ color: "var(--brand-mint)" }}>Oferta en efectivo</span>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(36px, 7vw, 80px)", color: "var(--white)", letterSpacing: "3px", lineHeight: 0.95, textTransform: "uppercase", marginBottom: "16px" }}>
            VENDE TU
            <br />
            CASA POR
            <br />
            EFECTIVO. YA.
          </h1>
          <p style={{ fontSize: "17px", color: "rgba(255,255,255,0.82)", maxWidth: "540px", lineHeight: 1.8, fontWeight: 300, marginBottom: "20px" }}>
            Compramos casas en Phoenix y en todo Arizona, en cualquier condición. Sin reparaciones, sin limpiezas y sin comisiones de agente. Recibe una oferta justa en 24 horas y cierra a tu ritmo. Hablamos español.
          </p>
          <div className="cash-hero-form" style={{ marginBottom: "20px" }}>
            <AddressOfferForm placeholder="Ingresa la dirección de tu casa..." cta="Obtener mi oferta →" landing="/es/oferta-en-efectivo" sourceSlug="es-oferta-en-efectivo" formId={CASH_OFFER_FORM_ID} />
          </div>
          <div style={{ display: "flex", gap: "20px", flexWrap: "wrap", marginBottom: "20px" }}>
            {STATS.map((item) => (
              <div key={item.label} style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "var(--radius-sm)", padding: "14px 20px", minWidth: "110px" }}>
                <div style={{ fontFamily: "var(--font-display)", fontSize: "26px", color: "var(--white)", letterSpacing: "1px" }}>{item.val}</div>
                <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.78)", textTransform: "uppercase", letterSpacing: "1px", marginTop: "2px" }}>{item.label}</div>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
            <a href={CONTACT.phoneHref} className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>
              Llama al {CONTACT.phone}
            </a>
            <Link href="/sell/cash" className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>
              English cash offer page
            </Link>
            <Link href="/es/calculadora-vender-casa" className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>
              Calculadora de neto
            </Link>
          </div>
        </div>
      </section>

      <section style={{ background: "var(--white)" }}>
        <div className="section">
          <div style={{ textAlign: "center", marginBottom: "52px" }}>
            <span className="section-label">El proceso</span>
            <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(32px, 4vw, 56px)", letterSpacing: "2px", textTransform: "uppercase", lineHeight: 1 }}>Tres pasos para vender</h2>
          </div>
          <div className="grid-3">
            {STEPS.map((step) => (
              <div key={step.n} style={{ background: "var(--blue-light)", border: "1px solid var(--blue-border)", borderRadius: "var(--radius)", padding: "32px 28px" }}>
                <div style={{ fontFamily: "var(--font-display)", fontSize: "13px", color: "var(--blue)", letterSpacing: "2px", marginBottom: "16px" }}>{step.n}</div>
                <h3 style={{ fontFamily: "var(--font-display)", fontSize: "22px", letterSpacing: "1px", textTransform: "uppercase", marginBottom: "10px" }}>{step.title}</h3>
                <p style={{ fontSize: "13.5px", color: "var(--mid)", lineHeight: 1.8 }}>{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section style={{ background: "var(--off-white)", borderTop: "1px solid var(--border-light)" }}>
        <div className="section">
          <div style={{ maxWidth: "720px", margin: "0 auto" }}>
            <span className="section-label">Preguntas frecuentes</span>
            <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(28px, 4vw, 48px)", letterSpacing: "2px", textTransform: "uppercase", marginBottom: "24px" }}>Preguntas comunes</h2>
            {FAQS.map((item, index) => (
              <div key={item.q} style={{ padding: "24px 0", borderBottom: index < FAQS.length - 1 ? "1px solid var(--border-light)" : "none" }}>
                <h3 style={{ fontFamily: "var(--font-display)", fontSize: "18px", letterSpacing: "0.5px", textTransform: "uppercase", marginBottom: "10px" }}>{item.q}</h3>
                <p style={{ fontSize: "14px", color: "var(--mid)", lineHeight: 1.8 }}>{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section style={{ background: "var(--white)", borderTop: "1px solid var(--border-light)" }}>
        <div className="section">
          <span className="section-label">También en español</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
            <Link href="/es/guias" style={{ padding: "8px 12px", borderRadius: "999px", border: "1px solid var(--border-light)", textDecoration: "none", color: "var(--near-black)", fontSize: "13px" }}>Guías en español</Link>
            <Link href="/es/guias/linea-de-tiempo-ejecucion-hipotecaria-arizona" style={{ padding: "8px 12px", borderRadius: "999px", border: "1px solid var(--border-light)", textDecoration: "none", color: "var(--near-black)", fontSize: "13px" }}>Ejecución hipotecaria</Link>
            <Link href="/es/guias/venta-casa-sucesion-probate-condado-maricopa" style={{ padding: "8px 12px", borderRadius: "999px", border: "1px solid var(--border-light)", textDecoration: "none", color: "var(--near-black)", fontSize: "13px" }}>Sucesión en Maricopa</Link>
            <Link href="/es/guias/como-vender-casa-rapido-como-esta-arizona" style={{ padding: "8px 12px", borderRadius: "999px", border: "1px solid var(--border-light)", textDecoration: "none", color: "var(--near-black)", fontSize: "13px" }}>Vender tal como está</Link>
            <Link href="/es/calculadora-vender-casa" style={{ padding: "8px 12px", borderRadius: "999px", border: "1px solid var(--border-light)", textDecoration: "none", color: "var(--near-black)", fontSize: "13px" }}>Calculadora</Link>
          </div>
        </div>
      </section>

      <section style={{ background: "var(--black)" }}>
        <div className="section" style={{ textAlign: "center" }}>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(36px, 5vw, 64px)", color: "var(--white)", letterSpacing: "2px", textTransform: "uppercase", lineHeight: 1, marginBottom: "16px" }}>
            ¿Listo para ver
            <br />
            tu número?
          </h2>
          <p style={{ fontSize: "15px", color: "rgba(255,255,255,0.82)", maxWidth: "380px", margin: "0 auto 32px", lineHeight: 1.75 }}>
            Oferta justa en efectivo en 24 horas. Sin obligación y sin presión.
          </p>
          <div style={{ maxWidth: "640px", margin: "0 auto 28px" }}>
            <SellerLeadForm landing="/es/oferta-en-efectivo" sourceSlug="es-oferta-en-efectivo" forceLang="es" />
          </div>
          <a href={CONTACT.phoneHref} className="btn-outline-white" style={{ padding: "14px 28px", fontSize: "14px" }}>
            Llama al {CONTACT.phone}
          </a>
        </div>
      </section>
    </>
  );
}
