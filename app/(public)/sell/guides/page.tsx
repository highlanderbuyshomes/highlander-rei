import type { Metadata } from "next";
import Link from "next/link";
import AddressOfferForm from "@/components/AddressOfferForm";
import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbJsonLd } from "@/lib/seo/jsonld";
import { SELLER_GUIDES } from "@/lib/seo/guides";
import { CITY_SITUATION_PAGES } from "@/lib/seo/city-situations";
import { ALL_CITY_PAGES, ALL_SITUATION_PAGES } from "@/lib/seo/landings";
import { SPANISH_SELLER_GUIDES } from "@/lib/seo/spanish-guides";
import { pageMetadata } from "@/lib/seo/metadata";
import { CASH_OFFER_FORM_ID } from "@/lib/seo/seller-pages";

export const metadata: Metadata = pageMetadata({
  title: "Arizona Seller Guides | Highlander REI",
  description:
    "Plain-language Arizona homeowner guides on selling fast, cash vs. listing, rentals with tenants, foreclosure timelines, Maricopa County probate sales, and as-is houses. General information, not legal advice.",
  path: "/sell/guides",
});

export default function GuidesHubPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Sell", path: "/sell" },
          { name: "Arizona seller guides", path: "/sell/guides" },
        ])}
      />
      <section style={{ background: "var(--off-white)", borderBottom: "1px solid var(--border-light)" }}>
        <div className="section" style={{ paddingBottom: "64px", textAlign: "center" }}>
          <span className="section-label">Arizona homeowners</span>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(40px, 7vw, 72px)", letterSpacing: "2px", textTransform: "uppercase", lineHeight: 0.95, marginBottom: "18px" }}>
            Seller guides
            <br />
            for Arizona.
          </h1>
          <p style={{ fontSize: "16px", color: "var(--mid)", maxWidth: "580px", margin: "0 auto 24px", lineHeight: 1.8 }}>
            Practical overviews of selling fast, cash vs. listing, occupied rentals, foreclosure timing, probate sales, and as-is houses. These pages are general information, not legal advice.
          </p>
          <div style={{ maxWidth: "640px", margin: "0 auto" }}>
            <AddressOfferForm placeholder="Enter your home address..." cta="Get My Cash Offer" landing="/sell/guides" sourceSlug="guides" formId={CASH_OFFER_FORM_ID} />
          </div>
        </div>
      </section>
      <section style={{ background: "var(--white)" }}>
        <div className="section">
          <div className="grid-3">
            {SELLER_GUIDES.map((guide) => (
              <Link
                key={guide.slug}
                href={guide.path}
                style={{ display: "block", background: "var(--off-white)", border: "1px solid var(--border-light)", borderRadius: "var(--radius)", padding: "26px 22px", textDecoration: "none" }}
              >
                <h2 style={{ fontFamily: "var(--font-display)", fontSize: "24px", color: "var(--black)", letterSpacing: "0.8px", textTransform: "uppercase", marginBottom: "10px" }}>{guide.h1}</h2>
                <p style={{ fontSize: "13.5px", color: "var(--mid)", lineHeight: 1.7 }}>{guide.description}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>
      <section style={{ background: "var(--off-white)", borderTop: "1px solid var(--border-light)" }}>
        <div className="section">
          <span className="section-label">Sell by City</span>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(24px, 4vw, 36px)", letterSpacing: "1.2px", textTransform: "uppercase", marginBottom: "16px" }}>Sell by City</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginBottom: "28px" }}>
            <Link href="/sell/areas" style={{ padding: "10px 14px", borderRadius: "999px", border: "1px solid var(--blue-border)", background: "var(--blue-light)", color: "var(--blue)", textDecoration: "none", fontSize: "13px", fontWeight: 600 }}>
              Sell by City
            </Link>
            {ALL_CITY_PAGES.map((city) => (
              <Link key={city.slug} href={city.path} style={{ padding: "10px 14px", borderRadius: "999px", border: "1px solid var(--border-light)", background: "var(--white)", color: "var(--near-black)", textDecoration: "none", fontSize: "13px" }}>
                {city.name.en}
              </Link>
            ))}
          </div>
          <span className="section-label">Sell by Situation</span>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(24px, 4vw, 36px)", letterSpacing: "1.2px", textTransform: "uppercase", marginBottom: "16px" }}>Sell by Situation</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
            <Link href="/sell/situations" style={{ padding: "10px 14px", borderRadius: "999px", border: "1px solid var(--blue-border)", background: "var(--blue-light)", color: "var(--blue)", textDecoration: "none", fontSize: "13px", fontWeight: 600 }}>
              Sell by Situation
            </Link>
            {ALL_SITUATION_PAGES.map((item) => (
              <Link key={item.slug} href={item.path} style={{ padding: "10px 14px", borderRadius: "999px", border: "1px solid var(--border-light)", background: "var(--white)", color: "var(--mid)", textDecoration: "none", fontSize: "13px" }}>
                {item.name.en}
              </Link>
            ))}
          </div>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(24px, 3.5vw, 36px)", letterSpacing: "1.2px", textTransform: "uppercase", margin: "32px 0 16px" }}>
            City and situation pages
          </h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginBottom: "28px" }}>
            {CITY_SITUATION_PAGES.map((item) => (
              <Link key={item.slug} href={item.path} style={{ padding: "10px 14px", borderRadius: "999px", border: "1px solid var(--border-light)", background: "var(--white)", color: "var(--near-black)", textDecoration: "none", fontSize: "13px" }}>
                {item.cityName} {item.situationName}
              </Link>
            ))}
          </div>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(24px, 3.5vw, 36px)", letterSpacing: "1.2px", textTransform: "uppercase", marginBottom: "16px" }}>
            Guías en español
          </h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
            <Link href="/es/guias" style={{ padding: "10px 14px", borderRadius: "999px", border: "1px solid var(--blue-border)", background: "var(--blue-light)", color: "var(--blue)", textDecoration: "none", fontSize: "13px", fontWeight: 600 }}>
              Guías en español
            </Link>
            {SPANISH_SELLER_GUIDES.map((guide) => (
              <Link key={guide.slug} href={guide.path} style={{ padding: "10px 14px", borderRadius: "999px", border: "1px solid var(--border-light)", background: "var(--white)", color: "var(--near-black)", textDecoration: "none", fontSize: "13px" }}>
                {guide.h1}
              </Link>
            ))}
            <Link href="/sell/calculator" style={{ padding: "10px 14px", borderRadius: "999px", border: "1px solid var(--blue-border)", background: "var(--blue-light)", color: "var(--blue)", textDecoration: "none", fontSize: "13px", fontWeight: 600 }}>
              Cash vs. listing calculator
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
