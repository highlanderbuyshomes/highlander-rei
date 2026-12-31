"use client";
import Link from "next/link";
import AddressOfferForm from "@/components/AddressOfferForm";
import SellerLeadForm from "@/components/seo/SellerLeadForm";
import { GUIDE_DISCLAIMER, SELLER_GUIDES, type SellerGuide } from "@/lib/seo/guides";
import { CONTACT } from "@/lib/site/contact";

export default function GuideView({ guide }: { guide: SellerGuide }) {
  return (
    <>
      <style>{`
        .guide-hero { background: var(--near-black); padding: 72px 48px 80px; }
        .guide-wrap { max-width: 860px; margin: 0 auto; }
        .guide-section { padding: 72px 48px; }
        @media (max-width: 900px) { .guide-hero, .guide-section { padding-left: 24px; padding-right: 24px; } }
        @media (max-width: 600px) { .guide-hero, .guide-section { padding-left: 16px; padding-right: 16px; } }
      `}</style>
      <section className="guide-hero">
        <div className="guide-wrap">
          <div style={{ fontSize: "12px", color: "rgba(255,255,255,0.4)", marginBottom: "18px" }}>
            <Link href="/" style={{ color: "inherit", textDecoration: "none" }}>Home</Link>
            {" / "}
            <Link href="/sell" style={{ color: "inherit", textDecoration: "none" }}>Sell</Link>
            {" / "}
            <Link href="/sell/guides" style={{ color: "inherit", textDecoration: "none" }}>Arizona seller guides</Link>
            {" / "}
            <span style={{ color: "rgba(255,255,255,0.7)" }}>{guide.eyebrow}</span>
          </div>
          <span className="section-label" style={{ color: "rgba(100,150,255,0.75)" }}>{guide.eyebrow}</span>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(32px, 5.5vw, 56px)", color: "var(--white)", letterSpacing: "1.2px", lineHeight: 1.05, textTransform: "uppercase", marginBottom: "18px" }}>
            {guide.h1}
          </h1>
          <p style={{ fontSize: "16px", color: "rgba(255,255,255,0.62)", lineHeight: 1.8, marginBottom: "28px" }}>{guide.intro}</p>
          <AddressOfferForm placeholder="Enter your home address..." cta="Get My Cash Offer" landing={guide.path} sourceSlug={guide.slug} />
          <div style={{ marginTop: "16px" }}>
            <a href={CONTACT.phoneHref} className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>Call {CONTACT.phone}</a>
          </div>
        </div>
      </section>

      {guide.sections.map((section) => (
        <section key={section.title} className="guide-section" style={{ background: "var(--white)", borderTop: "1px solid var(--border-light)" }}>
          <div className="guide-wrap">
            <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(24px, 4vw, 36px)", letterSpacing: "1px", textTransform: "uppercase", marginBottom: "14px" }}>{section.title}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph} style={{ fontSize: "15px", color: "var(--mid)", lineHeight: 1.85, marginBottom: "14px" }}>{paragraph}</p>
            ))}
          </div>
        </section>
      ))}

      <section className="guide-section" style={{ background: "var(--off-white)", borderTop: "1px solid var(--border-light)" }}>
        <div className="guide-wrap">
          <p style={{ fontSize: "13.5px", color: "var(--mid)", lineHeight: 1.8 }}>{GUIDE_DISCLAIMER}</p>
        </div>
      </section>

      <section className="guide-section" style={{ background: "var(--white)", borderTop: "1px solid var(--border-light)" }}>
        <div className="guide-wrap">
          <span className="section-label">Questions</span>
          {guide.faqs.map((item, i) => (
            <div key={item.q} style={{ padding: "20px 0", borderBottom: i < guide.faqs.length - 1 ? "1px solid var(--border-light)" : "none" }}>
              <h3 style={{ fontSize: "16px", fontWeight: 700, marginBottom: "8px" }}>{item.q}</h3>
              <p style={{ fontSize: "14px", color: "var(--mid)", lineHeight: 1.8 }}>{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="guide-section" style={{ background: "var(--off-white)", borderTop: "1px solid var(--border-light)" }}>
        <div className="guide-wrap">
          <SellerLeadForm landing={guide.path} sourceSlug={guide.slug} />
        </div>
      </section>

      <section className="guide-section" style={{ background: "var(--white)", borderTop: "1px solid var(--border-light)" }}>
        <div className="guide-wrap">
          <span className="section-label">Related Arizona pages</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginBottom: "22px" }}>
            {guide.relatedPaths.map((item) => (
              <Link key={item.href} href={item.href} style={{ padding: "8px 12px", borderRadius: "999px", border: "1px solid var(--border-light)", background: "var(--off-white)", color: "var(--near-black)", textDecoration: "none", fontSize: "13px" }}>
                {item.label}
              </Link>
            ))}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
            {SELLER_GUIDES.filter((item) => item.slug !== guide.slug).map((item) => (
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
