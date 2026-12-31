import type { Metadata } from "next";
import Link from "next/link";
import AddressOfferForm from "@/components/AddressOfferForm";
import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbJsonLd } from "@/lib/seo/jsonld";
import { CITY_SITUATION_PAGES } from "@/lib/seo/city-situations";
import { ALL_CITY_PAGES, ALL_SITUATION_PAGES } from "@/lib/seo/landings";
import { pageMetadata } from "@/lib/seo/metadata";
import { CASH_OFFER_FORM_ID } from "@/lib/seo/seller-pages";

export const metadata: Metadata = pageMetadata({
  title: "Sell by Situation in Arizona | Highlander REI",
  description:
    "Arizona homeowners selling because of foreclosure, probate, divorce, missed payments, problem tenants, tired-landlord fatigue, damage, code violations, relocation, vacancy, tax liens, bankruptcy, or major repairs. Cash offers, as-is, on your timeline.",
  path: "/sell/situations",
});

export default function SituationsHubPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Sell", path: "/sell" },
          { name: "Sell by Situation", path: "/sell/situations" },
        ])}
      />
      <section style={{ background: "var(--near-black)" }}>
        <div className="section" style={{ paddingBottom: "72px", textAlign: "center" }}>
          <span className="section-label" style={{ color: "var(--brand-mint)" }}>Sell by Situation</span>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(40px, 7vw, 72px)", color: "var(--white)", letterSpacing: "2px", textTransform: "uppercase", lineHeight: 0.95, marginBottom: "18px" }}>
            Sell by Situation
            <br />
            in Arizona.
          </h1>
          <p style={{ fontSize: "16px", color: "rgba(255,255,255,0.82)", maxWidth: "560px", margin: "0 auto 24px", lineHeight: 1.8 }}>
            Foreclosure, inherited property, divorce, missed payments, problem tenants, tired landlords, fire or water damage, code violations, relocation, vacant houses, tax liens, bankruptcy, or major repairs — each page covers how a cash sale works for Arizona sellers.
          </p>
          <div style={{ maxWidth: "640px", margin: "0 auto" }}>
            <AddressOfferForm placeholder="Enter your home address..." cta="Get My Cash Offer" landing="/sell/situations" sourceSlug="situations" formId={CASH_OFFER_FORM_ID} />
          </div>
        </div>
      </section>
      <section style={{ background: "var(--white)" }}>
        <div className="section">
          <div className="grid-3">
            {ALL_SITUATION_PAGES.map((item) => (
              <Link
                key={item.slug}
                href={item.path}
                style={{ display: "block", background: "var(--off-white)", border: "1px solid var(--border-light)", borderRadius: "var(--radius)", padding: "26px 22px", textDecoration: "none" }}
              >
                <h2 style={{ fontFamily: "var(--font-display)", fontSize: "24px", color: "var(--black)", letterSpacing: "0.8px", textTransform: "uppercase", marginBottom: "10px" }}>{item.name.en}</h2>
                <p style={{ fontSize: "13.5px", color: "var(--mid)", lineHeight: 1.7 }}>{item.description.en}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>
      <section style={{ background: "var(--off-white)", borderTop: "1px solid var(--border-light)" }}>
        <div className="section">
          <span className="section-label">Sell by City</span>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(28px, 4vw, 44px)", letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: "24px" }}>
            Sell by City
          </h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
            <Link href="/sell/areas" style={{ padding: "10px 14px", borderRadius: "999px", border: "1px solid var(--blue-border)", background: "var(--blue-light)", color: "var(--blue)", textDecoration: "none", fontSize: "13px", fontWeight: 600 }}>
              Sell by City
            </Link>
            <Link href="/sell/guides" style={{ padding: "10px 14px", borderRadius: "999px", border: "1px solid var(--blue-border)", background: "var(--blue-light)", color: "var(--blue)", textDecoration: "none", fontSize: "13px", fontWeight: 600 }}>
              Arizona seller guides
            </Link>
            {ALL_CITY_PAGES.map((city) => (
              <Link key={city.slug} href={city.path} style={{ padding: "10px 14px", borderRadius: "999px", border: "1px solid var(--border-light)", background: "var(--white)", color: "var(--near-black)", textDecoration: "none", fontSize: "13px" }}>
                {city.name.en}
              </Link>
            ))}
          </div>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(24px, 3.5vw, 36px)", letterSpacing: "1.2px", textTransform: "uppercase", margin: "32px 0 16px" }}>
            City and situation pages
          </h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
            {CITY_SITUATION_PAGES.map((item) => (
              <Link key={item.slug} href={item.path} style={{ padding: "10px 14px", borderRadius: "999px", border: "1px solid var(--border-light)", background: "var(--white)", color: "var(--near-black)", textDecoration: "none", fontSize: "13px" }}>
                {item.cityName} {item.situationName}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
