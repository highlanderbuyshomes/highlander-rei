"use client";
import Link from "next/link";
import AddressOfferForm from "@/components/AddressOfferForm";
import SellerHeroImage from "@/components/seo/SellerHeroImage";
import SellerLeadForm from "@/components/seo/SellerLeadForm";
import { counterpartPath } from "@/lib/seo/hreflang";
import { GUIDE_DISCLAIMER, SELLER_GUIDES, type SellerGuide } from "@/lib/seo/guides";
import { CASH_OFFER_FORM_ID } from "@/lib/seo/seller-pages";
import { CONTACT } from "@/lib/site/contact";

export default function GuideView({ guide }: { guide: SellerGuide }) {
  return (
    <>
      <style>{`
        .guide-hero { background: var(--near-black); padding: 72px 48px 80px; }
        .guide-wrap { max-width: 860px; margin: 0 auto; }
        .guide-section { padding: 72px 48px; }
        @media (max-width: 900px) { .guide-hero, .guide-section { padding-left: 24px; padding-right: 24px; } }
        @media (max-width: 600px) {
          .guide-hero { padding: 28px 16px 32px; }
          .guide-section { padding: 48px 16px; }
          .guide-hero h1 { font-size: clamp(28px, 8vw, 40px) !important; }
        }
      `}</style>
      <section className="guide-hero">
        <div className="guide-wrap">
          <div style={{ fontSize: "12px", color: "rgba(255,255,255,0.78)", marginBottom: "12px" }}>
            <Link href="/" style={{ color: "inherit", textDecoration: "underline" }}>Home</Link>
            {" / "}
            <Link href="/sell" style={{ color: "inherit", textDecoration: "underline" }}>Sell</Link>
            {" / "}
            <Link href="/sell/guides" style={{ color: "inherit", textDecoration: "underline" }}>Arizona seller guides</Link>
            {" / "}
            <span style={{ color: "rgba(255,255,255,0.92)" }}>{guide.eyebrow}</span>
          </div>
          <span className="section-label" style={{ color: "var(--brand-mint)" }}>{guide.eyebrow}</span>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(32px, 5.5vw, 56px)", color: "var(--white)", letterSpacing: "1.2px", lineHeight: 1.05, textTransform: "uppercase", marginBottom: "18px" }}>
            {guide.h1}
          </h1>
          <p style={{ fontSize: "16px", color: "rgba(255,255,255,0.82)", lineHeight: 1.8, marginBottom: "20px" }}>{guide.intro}</p>
          <AddressOfferForm placeholder="Enter your home address..." cta="Get My Cash Offer" landing={guide.path} sourceSlug={guide.slug} formId={CASH_OFFER_FORM_ID} />
          <div style={{ marginTop: "16px", display: "flex", flexWrap: "wrap", gap: "10px" }}>
            <a href={CONTACT.phoneHref} className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>Call {CONTACT.phone}</a>
            <Link href="/sell/cash" className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>Request a cash offer</Link>
            {counterpartPath(guide.path) ? (
              <Link href={counterpartPath(guide.path)!} className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>Leer en español</Link>
            ) : null}
          </div>
          <div style={{ marginTop: "22px" }}>
            <SellerHeroImage alt="Arizona house" />
          </div>
        </div>
      </section>

      {guide.howTo ? (
        <section className="guide-section" style={{ background: "var(--off-white)", borderTop: "1px solid var(--border-light)" }}>
          <div className="guide-wrap">
            <span className="section-label">Step by step</span>
            <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(24px, 4vw, 36px)", letterSpacing: "1px", textTransform: "uppercase", marginBottom: "18px" }}>{guide.howTo.name}</h2>
            <ol style={{ margin: 0, paddingLeft: "20px", display: "grid", gap: "14px" }}>
              {guide.howTo.steps.map((step) => (
                <li key={step.name} style={{ fontSize: "15px", color: "var(--mid)", lineHeight: 1.8 }}>
                  <strong style={{ color: "var(--near-black)" }}>{step.name}.</strong> {step.text}
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}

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
          <p style={{ fontSize: "13.5px", color: "var(--mid)", lineHeight: 1.8 }}>{guide.disclaimer ?? GUIDE_DISCLAIMER}</p>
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
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(24px, 4vw, 36px)", letterSpacing: "1px", textTransform: "uppercase", marginBottom: "12px" }}>Get a cash offer on this Arizona house</h2>
          <p style={{ fontSize: "15px", color: "var(--mid)", lineHeight: 1.8, marginBottom: "18px" }}>
            Share the address and we will follow up with a no-obligation cash number. You can also start on the{" "}
            <Link href="/sell/cash" style={{ color: "var(--blue)", textDecoration: "underline" }}>cash offer page</Link>.
          </p>
          <SellerLeadForm landing={guide.path} sourceSlug={guide.slug} />
          <div style={{ marginTop: "18px", display: "flex", flexWrap: "wrap", gap: "10px" }}>
            <Link href="/sell/cash" className="btn-blue" style={{ padding: "12px 20px", fontSize: "14px" }}>Get My Cash Offer</Link>
            <a href={CONTACT.phoneHref} style={{ padding: "12px 20px", fontSize: "14px", border: "1px solid var(--border-mid)", borderRadius: "999px", textDecoration: "none", color: "var(--near-black)", fontWeight: 700 }}>Call {CONTACT.phone}</a>
          </div>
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
            <Link href="/sell/areas" style={{ padding: "8px 12px", borderRadius: "999px", border: "1px solid var(--blue-border)", background: "var(--blue-light)", color: "var(--blue)", textDecoration: "none", fontSize: "13px", fontWeight: 600 }}>Sell by City</Link>
            <Link href="/sell/situations" style={{ padding: "8px 12px", borderRadius: "999px", border: "1px solid var(--blue-border)", background: "var(--blue-light)", color: "var(--blue)", textDecoration: "none", fontSize: "13px", fontWeight: 600 }}>Sell by Situation</Link>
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
