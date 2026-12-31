"use client";
import AddressOfferForm from "@/components/AddressOfferForm";
import SellerLeadForm from "@/components/seo/SellerLeadForm";
import { CONTACT } from "@/lib/site/contact";
import type { FaqItem } from "@/lib/seo/jsonld";

const STEPS = [
  { n: "01", title: "Tell us about the house", body: "Enter the address or call. We ask about condition, occupancy, timeline, and any known title issues. No obligation." },
  { n: "02", title: "Get a cash offer", body: "We review Arizona comps, condition, and payoff numbers, then send a no-obligation cash offer — usually within 24 hours." },
  { n: "03", title: "Close through Arizona title and escrow", body: "If you accept, a title company opens escrow, orders payoffs, prepares the deed, and closes on the date you choose. Funds disburse after recording." },
];

const ROWS = [
  { label: "Fees", cash: "$0 commissions; we cover standard closing costs", listing: "Typically 5–6% agent commission plus seller closing costs" },
  { label: "Repairs", cash: "None. We buy as-is", listing: "Usually expected before listing or after inspection" },
  { label: "Closing speed", cash: "As little as 7 days; often 14–21", listing: "Often 30–60 days after an accepted offer" },
  { label: "Certainty", cash: "Cash close, no buyer loan contingency", listing: "Can fall through on financing, appraisal, or inspection" },
  { label: "Showings", cash: "Usually one walkthrough", listing: "Repeated showings, often over weeks" },
];

export default function HowItWorksView({ faqs }: { faqs: FaqItem[] }) {
  return (
    <>
      <section className="seller-simple-hero" style={{ background: "var(--near-black)", padding: "72px 48px 80px" }}>
        <div style={{ maxWidth: "860px", margin: "0 auto" }}>
          <span className="section-label" style={{ color: "rgba(100,150,255,0.75)" }}>Arizona cash offer</span>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(36px, 6vw, 64px)", color: "var(--white)", letterSpacing: "1.5px", lineHeight: 1.02, textTransform: "uppercase", marginBottom: "18px" }}>
            How it works,
            <br />
            from offer to closing.
          </h1>
          <p style={{ fontSize: "16px", color: "rgba(255,255,255,0.62)", lineHeight: 1.8, marginBottom: "28px" }}>
            A Highlander cash sale is a direct purchase. You get a number, you choose the date, and an Arizona title company handles escrow, payoffs, and recording.
          </p>
          <AddressOfferForm placeholder="Enter your home address..." cta="Get My Cash Offer" landing="/how-it-works" sourceSlug="how-it-works" formId="cash-offer-form" />
          <div style={{ marginTop: "16px" }}>
            <a href={CONTACT.phoneHref} className="btn-outline-white" style={{ padding: "11px 18px", fontSize: "14px" }}>Call {CONTACT.phone}</a>
          </div>
        </div>
      </section>

      <section className="section">
        <span className="section-label">The timeline</span>
        <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(28px, 4vw, 44px)", letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: "28px" }}>Three steps. One closing date.</h2>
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
          <span className="section-label">Side by side</span>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(28px, 4vw, 44px)", letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: "24px" }}>Cash offer vs. traditional listing</h2>
          <div style={{ overflowX: "auto", background: "var(--white)", border: "1px solid var(--border-light)", borderRadius: "var(--radius)" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr 1.2fr", background: "var(--off-white)", borderBottom: "1px solid var(--border-light)" }}>
              <div style={{ padding: "12px 16px" }} />
              <div style={{ padding: "12px 16px", fontSize: "12px", fontWeight: 700, color: "var(--blue)", textTransform: "uppercase" }}>Highlander cash offer</div>
              <div style={{ padding: "12px 16px", fontSize: "12px", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase" }}>Traditional agent listing</div>
            </div>
            {ROWS.map((row) => (
              <div key={row.label} style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr 1.2fr", borderBottom: "1px solid var(--border-light)" }}>
                <div style={{ padding: "14px 16px", fontSize: "13px", fontWeight: 600 }}>{row.label}</div>
                <div style={{ padding: "14px 16px", fontSize: "13px", color: "var(--blue)" }}>{row.cash}</div>
                <div style={{ padding: "14px 16px", fontSize: "13px", color: "var(--mid)" }}>{row.listing}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div style={{ maxWidth: "760px" }}>
          <span className="section-label">Questions</span>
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
          <SellerLeadForm landing="/how-it-works" sourceSlug="how-it-works" />
        </div>
      </section>
    </>
  );
}
