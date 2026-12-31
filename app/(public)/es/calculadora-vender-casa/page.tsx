import type { Metadata } from "next";
import JsonLd from "@/components/seo/JsonLd";
import CalculatorView from "@/components/seo/CalculatorView";
import { CALCULATOR_FAQS } from "@/lib/seo/calculator";
import { hreflangFor } from "@/lib/seo/hreflang";
import { breadcrumbJsonLd, faqPageJsonLd, webApplicationJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";

const PATH = "/es/calculadora-vender-casa";

export const metadata: Metadata = pageMetadata({
  title: "Calculadora: oferta en efectivo vs. listado | Highlander REI",
  description:
    "Compara una venta ilustrativa en efectivo con un listado tradicional en el Condado de Maricopa. Edita reparaciones, comisiones, costos de cierre y meses en el mercado. Solo estimados.",
  path: PATH,
  locale: "es_US",
  languages: hreflangFor(PATH),
});

export default function SpanishCalculatorPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Inicio", path: "/" },
          { name: "Vender", path: "/es/vender-casa-rapido-arizona" },
          { name: "Calculadora para vender casa", path: PATH },
        ])}
      />
      <JsonLd
        data={webApplicationJsonLd({
          name: "Calculadora de oferta en efectivo vs. listado",
          description: "Calculadora ilustrativa de Arizona para comparar el neto de una venta en efectivo y un listado.",
          path: PATH,
          inLanguage: "es-US",
        })}
      />
      <JsonLd data={faqPageJsonLd(CALCULATOR_FAQS.es, "es-US")} />
      <CalculatorView lang="es" />
    </>
  );
}
