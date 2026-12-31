"use client";

import Link from "next/link";
import AddressOfferForm from "@/components/AddressOfferForm";
import SellerHeroImage from "@/components/seo/SellerHeroImage";
import SellerLeadForm from "@/components/seo/SellerLeadForm";
import { CITY_SITUATION_PAGES, type CitySituationPage } from "@/lib/seo/city-situations";
import { CASH_OFFER_FORM_ID } from "@/lib/seo/seller-pages";
import { CONTACT } from "@/lib/site/contact";

export default function CitySituationView({ page }: { page: CitySituationPage }) {
  const siblings = CITY_SITUATION_PAGES.filter((item) => item.slug !== page.slug);

  return (
    <>
      <style>{`
        .cs-hero { background: var(--near-black); padding: 72px 48px 80px; }
        .cs-wrap { max-width: 860px; margin: 0 auto; }
        .cs-section { padding: 72px 48px; }
        .cs-links { display: flex; flex-wrap: wrap; gap: 10px; }
        .cs-chip { display: inline-flex; padding: 8px 12px; border-radius: 999px; border: 1px solid var(--border-light); background: var(--white); color: var(--near-black); text-decoration: none; font-size: 13px; }
        @media (max-width: 900px) { .cs-hero, .cs-section { padding-left: 24px; padding-right: 24px; } }
        @media (max-width: 600px) {
          .cs-hero { padding: 28px 16px 32px; }
          .cs-section { padding: 48px 16px; }
          .cs-hero h1 { font-size: clamp(28px, 8vw, 40px) !important; }
        }
      `}</style>

      <section className="cs-hero">
        <div className="cs-wrap">
          <div style={{ fontSize: "12px", color: "rgba(255,255,255,0.78)", marginBottom: "12px" }}>
            <Link href="/" style={{ color: "inherit", textDecoration: "underline" }}>Home</Link>
            {" / "}
            <Link href="/sell" style={{ color: "inherit", textDecoration: "underline" }}>Sell</Link>
            {" / "}
            <Link href={`/sell/${page.citySlug}`} style={{ color: "inherit", textDecoration: "underline" }}>{page.cityName}</Link>
            {" / "}
            <span style={{ color: "rgba(255,255,255,0.92)" }}>{page.situationName}</span>
          </div>
          <span className="section-label" style={{ color: "var(--brand-mint)" }}>{page.eyebrow}</span>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(32px, 5.5vw, 56px)", color: "var(--white)", letterSpacing: "1.2px", lineHeight: 1.05, textTransform: "uppercase", marginBottom: "18px" }}>
            {page.h1}
          </h1>
          <p style={{ fontSize: "16px", color: "rgba(255,255,255,0.82)", lineHeight: 1.8, marginBottom: "20px" }}>{page.intro}</p>
          <AddressOfferForm placeholder="Enter your home address..." cta="Get My Cash Offer" landing={page.path} sourceSlug={page.slug} formId={CASH_OFFER_FORM_ID} />
          <div style={{ marginTop: "14px", fontSize: "12px", color: "rgba(255,255,255,0.78)" }}>No obligation · Free offer · Close on your timeline</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginTop: "16px" }}>
            <a href={CONTACT.phoneHref} className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>Call {CONTACT.phone}</a>
            <Link href="/sell/cash" className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>Request a cash offer</Link>
          </div>
          <div style={{ marginTop: "22px" }}>
            <SellerHeroImage alt={`${page.cityName} Arizona house`} />
          </div>
        </div>
      </section>

      <section className="cs-section" style={{ background: "var(--white)" }}>
        <div className="cs-wrap" style={{ display: "grid", gap: "22px" }}>
          <p style={{ fontSize: "15.5px", color: "var(--mid)", lineHeight: 1.85 }}>{page.localContext}</p>
          <p style={{ fontSize: "13.5px", color: "var(--mid)", lineHeight: 1.8, background: "var(--off-white)", border: "1px solid var(--border-light)", borderRadius: "var(--radius)", padding: "16px 18px" }}>
            {page.disclaimer}
          </p>
          <SellerLeadForm landing={page.path} sourceSlug={page.slug} />
        </div>
      </section>

      <section className="cs-section" style={{ background: "var(--off-white)", borderTop: "1px solid var(--border-light)" }}>
        <div style={{ maxWidth: "960px", margin: "0 auto" }}>
          <span className="section-label">What this means in {page.cityName}</span>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "16px", marginTop: "20px" }}>
            {page.highlights.map((item) => (
              <div key={item.title} style={{ background: "var(--white)", border: "1px solid var(--border-light)", borderRadius: "var(--radius)", padding: "24px 22px" }}>
                <h2 style={{ fontFamily: "var(--font-display)", fontSize: "20px", letterSpacing: "0.6px", textTransform: "uppercase", marginBottom: "8px" }}>{item.title}</h2>
                <p style={{ fontSize: "13.5px", color: "var(--mid)", lineHeight: 1.75 }}>{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {page.sections.map((section) => (
        <section key={section.title} className="cs-section" style={{ background: "var(--white)", borderTop: "1px solid var(--border-light)" }}>
          <div className="cs-wrap">
            <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(24px, 4vw, 36px)", letterSpacing: "1px", textTransform: "uppercase", marginBottom: "14px" }}>{section.title}</h2>
            <p style={{ fontSize: "15px", color: "var(--mid)", lineHeight: 1.85 }}>{section.body}</p>
          </div>
        </section>
      ))}

      <section className="cs-section" style={{ background: "var(--off-white)", borderTop: "1px solid var(--border-light)" }}>
        <div className="cs-wrap">
          <span className="section-label">Questions about this {page.cityName} sale</span>
          {page.faqs.map((item, index) => (
            <div key={item.q} style={{ padding: "20px 0", borderBottom: index < page.faqs.length - 1 ? "1px solid var(--border-light)" : "none" }}>
              <h3 style={{ fontSize: "16px", fontWeight: 700, marginBottom: "8px" }}>{item.q}</h3>
              <p style={{ fontSize: "14px", color: "var(--mid)", lineHeight: 1.8 }}>{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="cs-section" style={{ background: "var(--white)", borderTop: "1px solid var(--border-light)" }}>
        <div className="cs-wrap">
          <span className="section-label">Related Arizona pages</span>
          <div className="cs-links" style={{ marginBottom: "22px" }}>
            {page.relatedPaths.map((item) => (
              <Link key={item.href} href={item.href} className="cs-chip">{item.label}</Link>
            ))}
            <Link href="/sell/areas" className="cs-chip">Sell by City</Link>
            <Link href="/sell/situations" className="cs-chip">Sell by Situation</Link>
            <Link href="/sell/calculator" className="cs-chip">Cash vs. listing calculator</Link>
          </div>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "22px", letterSpacing: "0.8px", textTransform: "uppercase", marginBottom: "12px" }}>Other city and situation pages</h2>
          <div className="cs-links">
            {siblings.map((item) => (
              <Link key={item.slug} href={item.path} className="cs-chip">{item.cityName} {item.situationName}</Link>
            ))}
          </div>
        </div>
      </section>

      <section className="cs-section" style={{ background: "var(--near-black)", textAlign: "center" }}>
        <div className="cs-wrap">
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(32px, 5vw, 52px)", color: "var(--white)", letterSpacing: "1.4px", textTransform: "uppercase", marginBottom: "14px" }}>
            Ready to see your number?
          </h2>
          <AddressOfferForm placeholder="Enter your home address..." cta="Get My Cash Offer" landing={page.path} sourceSlug={page.slug} />
          <div style={{ marginTop: "16px" }}>
            <a href={CONTACT.phoneHref} className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>Call {CONTACT.phone}</a>
          </div>
        </div>
      </section>
    </>
  );
}
