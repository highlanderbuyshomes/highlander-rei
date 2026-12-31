import type { Metadata } from "next";
import Link from "next/link";
import AddressOfferForm from "@/components/AddressOfferForm";
import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";
import { CASH_OFFER_FORM_ID } from "@/lib/seo/seller-pages";
import { SPANISH_SELLER_GUIDES } from "@/lib/seo/spanish-guides";

const PATH = "/es/guias";

export const metadata: Metadata = pageMetadata({
  title: "Guías para vender casa en Arizona | Highlander REI",
  description:
    "Guías en español sobre ejecución hipotecaria en Arizona, venta de casa en sucesión en Maricopa y cómo vender tal como está. Información general, no consejo legal.",
  path: PATH,
  locale: "es_US",
});

export default function SpanishGuidesHubPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Inicio", path: "/" },
          { name: "Vender", path: "/es/vender-casa-rapido-arizona" },
          { name: "Guías en español", path: PATH },
        ])}
      />
      <section style={{ background: "var(--off-white)", borderBottom: "1px solid var(--border-light)" }}>
        <div className="section" style={{ paddingBottom: "64px", textAlign: "center" }}>
          <span className="section-label">Dueños de casa en Arizona</span>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(40px, 7vw, 72px)", letterSpacing: "2px", textTransform: "uppercase", lineHeight: 0.95, marginBottom: "18px" }}>
            Guías para vender
            <br />
            en Arizona.
          </h1>
          <p style={{ fontSize: "16px", color: "var(--mid)", maxWidth: "580px", margin: "0 auto 24px", lineHeight: 1.8 }}>
            Resúmenes claros sobre ejecución hipotecaria, sucesión en el Condado de Maricopa y ventas tal como está. Son información general, no consejo legal.
          </p>
          <div style={{ maxWidth: "640px", margin: "0 auto" }}>
            <AddressOfferForm placeholder="Ingresa la dirección de tu casa..." cta="Quiero mi oferta" landing={PATH} sourceSlug="es-guias" formId={CASH_OFFER_FORM_ID} />
          </div>
        </div>
      </section>
      <section style={{ background: "var(--white)" }}>
        <div className="section">
          <div className="grid-3">
            {SPANISH_SELLER_GUIDES.map((guide) => (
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
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginTop: "28px" }}>
            <Link href="/es/oferta-en-efectivo" style={{ padding: "10px 14px", borderRadius: "999px", border: "1px solid var(--blue-border)", background: "var(--blue-light)", color: "var(--blue)", textDecoration: "none", fontSize: "13px", fontWeight: 600 }}>
              Oferta en efectivo
            </Link>
            <Link href="/es/calculadora-vender-casa" style={{ padding: "10px 14px", borderRadius: "999px", border: "1px solid var(--blue-border)", background: "var(--blue-light)", color: "var(--blue)", textDecoration: "none", fontSize: "13px", fontWeight: 600 }}>
              Calculadora
            </Link>
            <Link href="/sell/guides" style={{ padding: "10px 14px", borderRadius: "999px", border: "1px solid var(--border-light)", background: "var(--white)", color: "var(--near-black)", textDecoration: "none", fontSize: "13px" }}>
              English seller guides
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
