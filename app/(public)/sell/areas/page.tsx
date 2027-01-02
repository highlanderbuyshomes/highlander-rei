import type { Metadata } from "next";
import Link from "next/link";
import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbJsonLd } from "@/lib/seo/jsonld";
import { ALL_CITY_PAGES, ALL_SITUATION_PAGES } from "@/lib/seo/landings";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Arizona Service Areas | Sell Your House | Highlander REI",
  description:
    "Highlander REI buys houses across the Phoenix metro, West Valley, East Valley, Pinal County, and Tucson. Browse city pages including Phoenix, Queen Creek, San Tan Valley, Maricopa, Casa Grande, Maryvale, and West Phoenix.",
  path: "/sell/areas",
});

export default function AreasHubPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Sell", path: "/sell" },
          { name: "Arizona service areas", path: "/sell/areas" },
        ])}
      />
      <section style={{ background: "var(--off-white)", borderBottom: "1px solid var(--border-light)" }}>
        <div className="section" style={{ paddingBottom: "64px", textAlign: "center" }}>
          <span className="section-label">Arizona</span>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(40px, 7vw, 72px)", letterSpacing: "2px", textTransform: "uppercase", lineHeight: 0.95, marginBottom: "18px" }}>
            Where we buy
            <br />
            in Arizona.
          </h1>
          <p style={{ fontSize: "16px", color: "var(--mid)", maxWidth: "560px", margin: "0 auto", lineHeight: 1.8 }}>
            We buy houses across the Phoenix metro, West Valley, East Valley, Pinal County, and Tucson. Open a city page for local context, or jump to a seller situation if that is the real reason you need to sell.
          </p>
        </div>
      </section>
      <section style={{ background: "var(--white)" }}>
        <div className="section">
          <div className="grid-3">
            {ALL_CITY_PAGES.map((city) => (
              <Link
                key={city.slug}
                href={city.path}
                style={{ display: "block", background: "var(--off-white)", border: "1px solid var(--border-light)", borderRadius: "var(--radius)", padding: "26px 22px", textDecoration: "none" }}
              >
                <div style={{ fontFamily: "var(--font-display)", fontSize: "28px", color: "var(--black)", letterSpacing: "1px", textTransform: "uppercase" }}>{city.name.en}</div>
                <div style={{ fontSize: "12px", color: "var(--blue)", margin: "4px 0 10px", fontWeight: 600 }}>Arizona</div>
                <p style={{ fontSize: "13.5px", color: "var(--mid)", lineHeight: 1.7 }}>{city.description.en}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>
      <section style={{ background: "var(--off-white)", borderTop: "1px solid var(--border-light)" }}>
        <div className="section">
          <span className="section-label">Seller situations</span>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(28px, 4vw, 44px)", letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: "24px" }}>
            Selling for a reason?
          </h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
            <Link href="/sell/guides" style={{ padding: "10px 14px", borderRadius: "999px", border: "1px solid var(--blue-border)", background: "var(--blue-light)", color: "var(--blue)", textDecoration: "none", fontSize: "13px", fontWeight: 600 }}>
              Arizona seller guides
            </Link>
            {ALL_SITUATION_PAGES.map((item) => (
              <Link key={item.slug} href={item.path} style={{ padding: "10px 14px", borderRadius: "999px", border: "1px solid var(--border-light)", background: "var(--white)", color: "var(--near-black)", textDecoration: "none", fontSize: "13px" }}>
                {item.name.en}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
