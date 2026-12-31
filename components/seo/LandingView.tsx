"use client";
import Link from "next/link";
import AddressOfferForm from "@/components/AddressOfferForm";
import SellerHeroImage from "@/components/seo/SellerHeroImage";
import SellerLeadForm from "@/components/seo/SellerLeadForm";
import { useLanguage } from "@/lib/LanguageContext";
import { SELLER_GUIDES } from "@/lib/seo/guides";
import { citySituationPagesForCity, citySituationPagesForSituation } from "@/lib/seo/city-situations";
import { ALL_CITY_PAGES, ALL_SITUATION_PAGES, getRelatedPages } from "@/lib/seo/landings";
import { CASH_OFFER_FORM_ID } from "@/lib/seo/seller-pages";
import { CONTACT } from "@/lib/site/contact";
import type { LandingPageContent } from "@/lib/seo/types";

export default function LandingView({ page }: { page: LandingPageContent }) {
  const { lang } = useLanguage();
  const related = getRelatedPages(page);
  const otherCities = ALL_CITY_PAGES.filter((city) => city.slug !== page.slug);
  const otherSituations = ALL_SITUATION_PAGES.filter((item) => item.slug !== page.slug);
  const localPages =
    page.kind === "city" ? citySituationPagesForCity(page.slug) : citySituationPagesForSituation(page.slug);

  const copy = {
    en: {
      placeholder: "Enter your home address...",
      cta: "Get My Cash Offer",
      trust: "No obligation · Free offer · Close on your timeline",
      call: `Call ${CONTACT.phone}`,
      trustLocal: "Arizona cash buyer",
      trustAsIs: "As-is, any condition",
      trustClose: "Close in as little as 7 days",
      trustFees: "$0 commissions or fees",
      guides: "Arizona seller guides",
      highlights: "What this means for you",
      faq: "Questions about this sale",
      related: "Related Arizona pages",
      cities: "Sell by City",
      situations: "Sell by Situation",
      areas: "Sell by City",
      sell: "Sell options",
      ready: "Ready to see your number?",
      readySub: "It takes a couple of minutes. No commitment. No cost.",
      cash: "Request a cash offer",
      local: "Local city and situation pages",
      calculator: "Cash vs. listing calculator",
    },
    es: {
      placeholder: "Ingresa la dirección de tu casa...",
      cta: "Obtener Mi Oferta",
      trust: "Sin obligación · Oferta gratuita · Cierre a tu ritmo",
      call: `Llama al ${CONTACT.phone}`,
      trustLocal: "Comprador en efectivo en Arizona",
      trustAsIs: "Tal como está, cualquier condición",
      trustClose: "Cierre en tan solo 7 días",
      trustFees: "$0 comisiones o cargos",
      guides: "Guías para vendedores en Arizona",
      highlights: "Qué significa esto para ti",
      faq: "Preguntas sobre esta venta",
      related: "Páginas relacionadas de Arizona",
      cities: "Vender por ciudad",
      situations: "Vender por situación",
      areas: "Vender por ciudad",
      sell: "Opciones para vender",
      ready: "¿Listo para ver tu número?",
      readySub: "Toma un par de minutos. Sin compromiso. Sin costo.",
      cash: "Pedir una oferta en efectivo",
      local: "Páginas locales de ciudad y situación",
      calculator: "Calculadora de efectivo vs. listado",
    },
  }[lang];

  return (
    <>
      <style>{`
        .landing-hero { background: var(--near-black); padding: 72px 48px 80px; }
        .landing-wrap { max-width: 860px; margin: 0 auto; }
        .landing-section { padding: 80px 48px; }
        .landing-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
        .landing-links { display: flex; flex-wrap: wrap; gap: 10px; }
        .landing-chip { display: inline-flex; padding: 8px 12px; border-radius: 999px; border: 1px solid var(--border-light); background: var(--white); color: var(--near-black); text-decoration: none; font-size: 13px; }
        .landing-chip:hover { border-color: var(--blue-border); background: var(--blue-light); }
        .landing-hero-grid { display: grid; gap: 24px; }
        @media (max-width: 900px) {
          .landing-hero, .landing-section { padding-left: 24px; padding-right: 24px; }
          .landing-grid { grid-template-columns: 1fr; }
        }
        @media (max-width: 600px) {
          .landing-hero { padding: 28px 16px 32px; }
          .landing-section { padding: 48px 16px; }
          .landing-hero h1 { font-size: clamp(28px, 8vw, 40px) !important; margin-bottom: 12px !important; }
          .landing-hero-intro { margin-bottom: 16px !important; }
        }
      `}</style>

      <section className="landing-hero">
        <div className="landing-wrap landing-hero-grid">
          <div style={{ fontSize: "12px", color: "rgba(255,255,255,0.78)", marginBottom: "12px" }}>
            <Link href="/" style={{ color: "inherit", textDecoration: "underline" }}>Home</Link>
            {" / "}
            <Link href="/sell" style={{ color: "inherit", textDecoration: "underline" }}>{copy.sell}</Link>
            {" / "}
            <Link href={page.kind === "city" ? "/sell/areas" : "/sell/situations"} style={{ color: "inherit", textDecoration: "underline" }}>
              {page.kind === "city" ? copy.areas : copy.situations}
            </Link>
            {" / "}
            <span style={{ color: "rgba(255,255,255,0.92)" }}>{page.name[lang]}</span>
          </div>
          <span className="section-label" style={{ color: "var(--brand-mint)" }}>{page.eyebrow[lang]}</span>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(34px, 6vw, 64px)", color: "var(--white)", letterSpacing: "1.5px", lineHeight: 1.02, textTransform: "uppercase", marginBottom: "18px" }}>
            {page.h1[lang]}
          </h1>
          <p className="landing-hero-intro" style={{ fontSize: "16px", color: "rgba(255,255,255,0.82)", lineHeight: 1.8, marginBottom: "20px" }}>{page.intro[lang]}</p>
          <AddressOfferForm placeholder={copy.placeholder} cta={copy.cta} landing={page.path} sourceSlug={page.slug} formId={CASH_OFFER_FORM_ID} />
          <div style={{ marginTop: "14px", fontSize: "12px", color: "rgba(255,255,255,0.78)" }}>{copy.trust}</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginTop: "16px" }}>
            <a href={CONTACT.phoneHref} className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>{copy.call}</a>
            <Link href="/sell/cash" className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>{copy.cash}</Link>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "18px" }}>
            {[copy.trustLocal, copy.trustAsIs, copy.trustClose, copy.trustFees].map((item) => (
              <span key={item} style={{ fontSize: "11.5px", color: "rgba(255,255,255,0.86)", border: "1px solid rgba(255,255,255,0.28)", borderRadius: "999px", padding: "5px 10px" }}>{item}</span>
            ))}
          </div>
          <SellerHeroImage alt={`${page.name.en} Arizona house`} />
        </div>
      </section>

      <section className="landing-section" style={{ background: "var(--white)" }}>
        <div className="landing-wrap" style={{ display: "grid", gap: "28px" }}>
          <p style={{ fontSize: "15.5px", color: "var(--mid)", lineHeight: 1.85 }}>{page.localContext[lang]}</p>
          {page.disclaimer ? (
            <p style={{ fontSize: "13.5px", color: "var(--mid)", lineHeight: 1.8, background: "var(--off-white)", border: "1px solid var(--border-light)", borderRadius: "var(--radius)", padding: "16px 18px" }}>
              {page.disclaimer[lang]}
            </p>
          ) : null}
          <SellerLeadForm landing={page.path} sourceSlug={page.slug} />
        </div>
      </section>

      <section className="landing-section" style={{ background: "var(--off-white)", borderTop: "1px solid var(--border-light)" }}>
        <div style={{ maxWidth: "960px", margin: "0 auto" }}>
          <span className="section-label">{copy.highlights}</span>
          <div className="landing-grid" style={{ marginTop: "20px" }}>
            {page.highlights.map((item) => (
              <div key={item.title.en} style={{ background: "var(--white)", border: "1px solid var(--border-light)", borderRadius: "var(--radius)", padding: "24px 22px" }}>
                <h2 style={{ fontFamily: "var(--font-display)", fontSize: "20px", letterSpacing: "0.6px", textTransform: "uppercase", marginBottom: "8px" }}>{item.title[lang]}</h2>
                <p style={{ fontSize: "13.5px", color: "var(--mid)", lineHeight: 1.75 }}>{item.body[lang]}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {page.sections.map((section) => (
        <section key={section.title.en} className="landing-section" style={{ background: "var(--white)", borderTop: "1px solid var(--border-light)" }}>
          <div className="landing-wrap">
            <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(26px, 4vw, 40px)", letterSpacing: "1.2px", textTransform: "uppercase", marginBottom: "14px" }}>{section.title[lang]}</h2>
            <p style={{ fontSize: "15px", color: "var(--mid)", lineHeight: 1.85 }}>{section.body[lang]}</p>
          </div>
        </section>
      ))}

      <section className="landing-section" style={{ background: "var(--off-white)", borderTop: "1px solid var(--border-light)" }}>
        <div className="landing-wrap">
          <span className="section-label">{copy.faq}</span>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(26px, 4vw, 40px)", letterSpacing: "1.2px", textTransform: "uppercase", marginBottom: "24px" }}>
            {page.name[lang]}
          </h2>
          {page.faqs.map((item, i) => (
            <div key={item.q.en} style={{ padding: "20px 0", borderBottom: i < page.faqs.length - 1 ? "1px solid var(--border-light)" : "none" }}>
              <h3 style={{ fontSize: "16px", fontWeight: 700, marginBottom: "8px" }}>{item.q[lang]}</h3>
              <p style={{ fontSize: "14px", color: "var(--mid)", lineHeight: 1.8 }}>{item.a[lang]}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="landing-section" style={{ background: "var(--white)", borderTop: "1px solid var(--border-light)" }}>
        <div style={{ maxWidth: "960px", margin: "0 auto" }}>
          <span className="section-label">{copy.related}</span>
          <div className="landing-links" style={{ marginBottom: "28px" }}>
            {related.map((item) => (
              <Link key={item.slug} href={item.path} className="landing-chip">{item.name[lang]}</Link>
            ))}
            <Link href="/sell/calculator" className="landing-chip">{copy.calculator}</Link>
          </div>
          {localPages.length > 0 ? (
            <>
              <h2 style={{ fontFamily: "var(--font-display)", fontSize: "22px", letterSpacing: "0.8px", textTransform: "uppercase", marginBottom: "12px" }}>{copy.local}</h2>
              <div className="landing-links" style={{ marginBottom: "24px" }}>
                {localPages.map((item) => (
                  <Link key={item.slug} href={item.path} className="landing-chip">
                    {item.cityName} {item.situationName}
                  </Link>
                ))}
              </div>
            </>
          ) : null}
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "22px", letterSpacing: "0.8px", textTransform: "uppercase", marginBottom: "12px" }}>{copy.cities}</h2>
          <div className="landing-links" style={{ marginBottom: "24px" }}>
            {otherCities.map((city) => (
              <Link key={city.slug} href={city.path} className="landing-chip">{city.name[lang]}</Link>
            ))}
            <Link href="/sell/areas" className="landing-chip">{copy.areas}</Link>
          </div>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "22px", letterSpacing: "0.8px", textTransform: "uppercase", marginBottom: "12px" }}>{copy.situations}</h2>
          <div className="landing-links" style={{ marginBottom: "24px" }}>
            {otherSituations.map((item) => (
              <Link key={item.slug} href={item.path} className="landing-chip">{item.name[lang]}</Link>
            ))}
            <Link href="/sell/situations" className="landing-chip">{copy.situations}</Link>
          </div>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "22px", letterSpacing: "0.8px", textTransform: "uppercase", marginBottom: "12px" }}>{copy.guides}</h2>
          <div className="landing-links">
            <Link href="/sell/guides" className="landing-chip">{copy.guides}</Link>
            {SELLER_GUIDES.map((guide) => (
              <Link key={guide.slug} href={guide.path} className="landing-chip">{guide.h1}</Link>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-section" style={{ background: "var(--near-black)", textAlign: "center" }}>
        <div className="landing-wrap">
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(32px, 5vw, 56px)", color: "var(--white)", letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: "14px" }}>{copy.ready}</h2>
          <p style={{ fontSize: "15px", color: "rgba(255,255,255,0.82)", marginBottom: "28px" }}>{copy.readySub}</p>
          <AddressOfferForm placeholder={copy.placeholder} cta={copy.cta} landing={page.path} sourceSlug={page.slug} style={{ boxShadow: "0 8px 32px rgba(0,0,0,0.35)" }} />
          <div style={{ marginTop: "16px" }}>
            <a href={CONTACT.phoneHref} className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>{copy.call}</a>
          </div>
        </div>
      </section>
    </>
  );
}
