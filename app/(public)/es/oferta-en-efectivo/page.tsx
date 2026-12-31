import type { Metadata } from "next";
import JsonLd from "@/components/seo/JsonLd";
import SpanishCashView from "@/components/seo/SpanishCashView";
import { hreflangFor } from "@/lib/seo/hreflang";
import { breadcrumbJsonLd, faqPageJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";

const PATH = "/es/oferta-en-efectivo";

const SPANISH_CASH_FAQS = [
  { q: "¿Cómo determinan la oferta en efectivo?", a: "Revisamos ventas comparables recientes en tu área de Arizona, las condiciones del mercado y el estado de la casa. El objetivo es una oferta justa, sin el costo y el tiempo de reparar y listar." },
  { q: "¿La oferta realmente no tiene comisiones?", a: "Sí. En una venta directa a Highlander no hay comisión de listado. El número que ofrecemos es el número que recibes, si el título está limpio." },
  { q: "¿Qué pasa si la casa necesita reparaciones mayores?", a: "Compramos casas tal como están, incluyendo problemas de techo, aire acondicionado, cimentación, fuego o agua. No tienes que reparar antes de pedir la oferta." },
  { q: "¿Qué tan rápido pueden cerrar?", a: "En algunos casos podemos cerrar en 7 días. La mayoría de las transacciones cierran en 14–21 días, según el título y tu agenda." },
  { q: "¿Atienden todo Arizona?", a: "Compramos en el metro de Phoenix, el Condado de Maricopa, el West Valley, el East Valley y Tucson." },
];

export const metadata: Metadata = pageMetadata({
  title: "Oferta en efectivo por tu casa en Arizona | Highlander REI",
  description:
    "Pide una oferta en efectivo por una casa en Phoenix o Arizona. Sin reparaciones ni comisiones. Formulario en español y llamada al (480) 919-2344.",
  path: PATH,
  locale: "es_US",
  languages: hreflangFor(PATH),
});

export default function SpanishCashPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Inicio", path: "/" },
          { name: "Vender", path: "/es/vender-casa-rapido-arizona" },
          { name: "Oferta en efectivo", path: PATH },
        ])}
      />
      <JsonLd data={faqPageJsonLd(SPANISH_CASH_FAQS, "es-US")} />
      <SpanishCashView />
    </>
  );
}
