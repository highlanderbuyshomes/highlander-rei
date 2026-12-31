"use client";
import Link from "next/link";
import AddressOfferForm from "@/components/AddressOfferForm";
import SellerLeadForm from "@/components/seo/SellerLeadForm";
import { CONTACT } from "@/lib/site/contact";
import type { FaqItem } from "@/lib/seo/jsonld";

const STEPS = [
  { n: "01", title: "Cuéntanos de la casa", body: "Mándanos la dirección o llámanos. Hablamos de la condición, si hay inquilinos y del plazo que necesitas. Sin compromiso." },
  { n: "02", title: "Recibe una oferta en efectivo", body: "Revisamos comparables de Arizona y te mandamos una oferta clara, normalmente en 24 horas. No estás obligado a aceptar." },
  { n: "03", title: "Cierra con título en Arizona", body: "Si aceptas, una compañía de título abre el escrow, pide los pagos pendientes y cierra el día que tú elijas." },
];

const SITUATIONS = [
  { href: "/sell/foreclosure", title: "Ejecución hipotecaria", body: "Si ya hay un aviso de trustee sale, el tiempo importa. Una venta en efectivo a veces puede cerrar antes de la subasta." },
  { href: "/sell/inherited-property", title: "Herencia o probate", body: "Si heredaste una casa, no tienes que vaciarla primero. Trabajamos con herederos y con quien tenga autoridad para vender." },
  { href: "/sell/divorce", title: "Divorcio", body: "Una sola oferta y una fecha de cierre pueden facilitar la división de un bien compartido." },
  { href: "/sell/problem-tenants", title: "Inquilinos", body: "Compramos rentas ocupadas. No tienes que entregar la casa vacía." },
  { href: "/sell/sell-as-is", title: "Casas para reparar", body: "Techos, aire acondicionado, albercas y casas para arreglar: las compramos tal como están." },
];

export default function SpanishSellerView({ faqs }: { faqs: FaqItem[] }) {
  return (
    <>
      <section className="seller-simple-hero" style={{ background: "var(--near-black)", padding: "72px 48px 80px" }}>
        <div style={{ maxWidth: "860px", margin: "0 auto" }}>
          <span className="section-label" style={{ color: "rgba(100,150,255,0.75)" }}>Phoenix · West Valley · Tucson</span>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(34px, 6vw, 60px)", color: "var(--white)", letterSpacing: "1.4px", lineHeight: 1.05, textTransform: "uppercase", marginBottom: "18px" }}>
            Compramos casas
            <br />
            en cash en Arizona.
          </h1>
          <p style={{ fontSize: "16px", color: "rgba(255,255,255,0.62)", lineHeight: 1.8, marginBottom: "28px" }}>
            Si necesitas vender en Phoenix, el West Valley o Tucson, te hacemos una oferta en efectivo. Sin comisiones, sin reparaciones y con cierre a tu ritmo. Hablamos español.
          </p>
          <AddressOfferForm placeholder="Escribe la dirección de tu casa..." cta="Quiero mi oferta" landing="/es/vender-casa-rapido-arizona" sourceSlug="es-vender-casa-rapido-arizona" formId="cash-offer-form" />
          <div style={{ marginTop: "16px", display: "flex", flexWrap: "wrap", gap: "10px" }}>
            <a href={CONTACT.phoneHref} className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>Llama al {CONTACT.phone}</a>
            <Link href="/es/oferta-en-efectivo" className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>Oferta en efectivo</Link>
            <Link href="/es/calculadora-vender-casa" className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>Calculadora</Link>
            <Link href="/es/guias" className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>Guías en español</Link>
          </div>
        </div>
      </section>

      <section className="section">
        <span className="section-label">Cómo funciona</span>
        <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(28px, 4vw, 44px)", letterSpacing: "1.4px", textTransform: "uppercase", marginBottom: "28px" }}>Tres pasos. Una fecha de cierre.</h2>
        <div className="grid-3">
          {STEPS.map((step) => (
            <div key={step.n} style={{ background: "var(--off-white)", border: "1px solid var(--border-light)", borderRadius: "var(--radius)", padding: "26px 22px" }}>
              <div style={{ fontFamily: "var(--font-display)", fontSize: "13px", color: "var(--blue)", letterSpacing: "2px", marginBottom: "12px" }}>{step.n}</div>
              <h3 style={{ fontFamily: "var(--font-display)", fontSize: "22px", letterSpacing: "0.6px", textTransform: "uppercase", marginBottom: "8px" }}>{step.title}</h3>
              <p style={{ fontSize: "13.5px", color: "var(--mid)", lineHeight: 1.75 }}>{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section style={{ background: "var(--off-white)", borderTop: "1px solid var(--border-light)" }}>
        <div className="section">
          <span className="section-label">Situaciones comunes</span>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(28px, 4vw, 44px)", letterSpacing: "1.4px", textTransform: "uppercase", marginBottom: "24px" }}>Vendemos en casi cualquier circunstancia</h2>
          <div className="grid-3">
            {SITUATIONS.map((item) => (
              <Link key={item.href} href={item.href} style={{ display: "block", background: "var(--white)", border: "1px solid var(--border-light)", borderRadius: "var(--radius)", padding: "24px 22px", textDecoration: "none" }}>
                <h3 style={{ fontFamily: "var(--font-display)", fontSize: "20px", color: "var(--black)", letterSpacing: "0.5px", textTransform: "uppercase", marginBottom: "8px" }}>{item.title}</h3>
                <p style={{ fontSize: "13.5px", color: "var(--mid)", lineHeight: 1.75 }}>{item.body}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div style={{ maxWidth: "760px" }}>
          <span className="section-label">Preguntas frecuentes</span>
          {faqs.map((item, i) => (
            <div key={item.q} style={{ padding: "20px 0", borderBottom: i < faqs.length - 1 ? "1px solid var(--border-light)" : "none" }}>
              <h3 style={{ fontSize: "16px", fontWeight: 700, marginBottom: "8px" }}>{item.q}</h3>
              <p style={{ fontSize: "14px", color: "var(--mid)", lineHeight: 1.8 }}>{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      <section style={{ background: "var(--off-white)", borderTop: "1px solid var(--border-light)" }}>
        <div className="section" style={{ maxWidth: "720px" }}>
          <SellerLeadForm landing="/es/vender-casa-rapido-arizona" sourceSlug="es-vender-casa-rapido-arizona" forceLang="es" />
        </div>
      </section>
    </>
  );
}
