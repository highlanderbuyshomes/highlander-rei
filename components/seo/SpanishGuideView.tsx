"use client";

import Link from "next/link";
import AddressOfferForm from "@/components/AddressOfferForm";
import SellerHeroImage from "@/components/seo/SellerHeroImage";
import SellerLeadForm from "@/components/seo/SellerLeadForm";
import { CASH_OFFER_FORM_ID } from "@/lib/seo/seller-pages";
import { SPANISH_SELLER_GUIDES, type SpanishSellerGuide } from "@/lib/seo/spanish-guides";
import { CONTACT } from "@/lib/site/contact";

export default function SpanishGuideView({ guide }: { guide: SpanishSellerGuide }) {
  return (
    <>
      <style>{`
        .es-guide-hero { background: var(--near-black); padding: 72px 48px 80px; }
        .es-guide-wrap { max-width: 860px; margin: 0 auto; }
        .es-guide-section { padding: 72px 48px; }
        @media (max-width: 900px) { .es-guide-hero, .es-guide-section { padding-left: 24px; padding-right: 24px; } }
        @media (max-width: 600px) {
          .es-guide-hero { padding: 28px 16px 32px; }
          .es-guide-section { padding: 48px 16px; }
        }
      `}</style>
      <section className="es-guide-hero">
        <div className="es-guide-wrap">
          <div style={{ fontSize: "12px", color: "rgba(255,255,255,0.78)", marginBottom: "12px" }}>
            <Link href="/" style={{ color: "inherit", textDecoration: "underline" }}>Inicio</Link>
            {" / "}
            <Link href="/es/vender-casa-rapido-arizona" style={{ color: "inherit", textDecoration: "underline" }}>Vender</Link>
            {" / "}
            <Link href="/es/guias" style={{ color: "inherit", textDecoration: "underline" }}>Guías en español</Link>
            {" / "}
            <span style={{ color: "rgba(255,255,255,0.92)" }}>{guide.eyebrow}</span>
          </div>
          <span className="section-label" style={{ color: "var(--brand-mint)" }}>{guide.eyebrow}</span>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(32px, 5.5vw, 56px)", color: "var(--white)", letterSpacing: "1.2px", lineHeight: 1.05, textTransform: "uppercase", marginBottom: "18px" }}>
            {guide.h1}
          </h1>
          <p style={{ fontSize: "16px", color: "rgba(255,255,255,0.82)", lineHeight: 1.8, marginBottom: "20px" }}>{guide.intro}</p>
          <AddressOfferForm placeholder="Ingresa la dirección de tu casa..." cta="Quiero mi oferta" landing={guide.path} sourceSlug={`es-${guide.slug}`.slice(0, 80)} formId={CASH_OFFER_FORM_ID} />
          <div style={{ marginTop: "16px", display: "flex", flexWrap: "wrap", gap: "10px" }}>
            <a href={CONTACT.phoneHref} className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>Llama al {CONTACT.phone}</a>
            <Link href="/es/oferta-en-efectivo" className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>Pedir una oferta en efectivo</Link>
            <Link href={guide.englishPath} className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>Read in English</Link>
          </div>
          <div style={{ marginTop: "22px" }}>
            <SellerHeroImage alt="Casa en Arizona" />
          </div>
        </div>
      </section>

      {guide.sections.map((section) => (
        <section key={section.title} className="es-guide-section" style={{ background: "var(--white)", borderTop: "1px solid var(--border-light)" }}>
          <div className="es-guide-wrap">
            <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(24px, 4vw, 36px)", letterSpacing: "1px", textTransform: "uppercase", marginBottom: "14px" }}>{section.title}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph} style={{ fontSize: "15px", color: "var(--mid)", lineHeight: 1.85, marginBottom: "14px" }}>{paragraph}</p>
            ))}
          </div>
        </section>
      ))}

      <section className="es-guide-section" style={{ background: "var(--off-white)", borderTop: "1px solid var(--border-light)" }}>
        <div className="es-guide-wrap">
          <p style={{ fontSize: "13.5px", color: "var(--mid)", lineHeight: 1.8 }}>{guide.disclaimer}</p>
        </div>
      </section>

      <section className="es-guide-section" style={{ background: "var(--white)", borderTop: "1px solid var(--border-light)" }}>
        <div className="es-guide-wrap">
          <span className="section-label">Preguntas</span>
          {guide.faqs.map((item, index) => (
            <div key={item.q} style={{ padding: "20px 0", borderBottom: index < guide.faqs.length - 1 ? "1px solid var(--border-light)" : "none" }}>
              <h3 style={{ fontSize: "16px", fontWeight: 700, marginBottom: "8px" }}>{item.q}</h3>
              <p style={{ fontSize: "14px", color: "var(--mid)", lineHeight: 1.8 }}>{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="es-guide-section" style={{ background: "var(--off-white)", borderTop: "1px solid var(--border-light)" }}>
        <div className="es-guide-wrap">
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(24px, 4vw, 36px)", letterSpacing: "1px", textTransform: "uppercase", marginBottom: "12px" }}>Pide una oferta en efectivo</h2>
          <SellerLeadForm landing={guide.path} sourceSlug={`es-${guide.slug}`.slice(0, 80)} forceLang="es" />
        </div>
      </section>

      <section className="es-guide-section" style={{ background: "var(--white)", borderTop: "1px solid var(--border-light)" }}>
        <div className="es-guide-wrap">
          <span className="section-label">Páginas relacionadas</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
            {guide.relatedPaths.map((item) => (
              <Link key={item.href} href={item.href} style={{ padding: "8px 12px", borderRadius: "999px", border: "1px solid var(--border-light)", background: "var(--off-white)", color: "var(--near-black)", textDecoration: "none", fontSize: "13px" }}>
                {item.label}
              </Link>
            ))}
            {SPANISH_SELLER_GUIDES.filter((item) => item.slug !== guide.slug).map((item) => (
              <Link key={item.slug} href={item.path} style={{ padding: "8px 12px", borderRadius: "999px", border: "1px solid var(--border-light)", background: "var(--off-white)", color: "var(--mid)", textDecoration: "none", fontSize: "13px" }}>
                {item.h1}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
