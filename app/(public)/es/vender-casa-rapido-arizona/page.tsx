import type { Metadata } from "next";
import JsonLd from "@/components/seo/JsonLd";
import SpanishSellerView from "./SpanishSellerView";
import { breadcrumbJsonLd, faqPageJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata, SELLER_HREFLANG } from "@/lib/seo/metadata";

export const SPANISH_FAQS = [
  { q: "¿Compran casas en Phoenix, el West Valley y Tucson?", a: "Sí. Compramos casas en efectivo en el metro de Phoenix, el West Valley, el East Valley y Tucson. La oferta se basa en comparables locales, no en un promedio de todo el estado." },
  { q: "¿Tengo que reparar o limpiar la casa?", a: "No. Compramos tal como está. Puedes dejar muebles y cosas que no quieras. Nosotros nos encargamos después del cierre." },
  { q: "¿Hay comisiones de agente?", a: "No en una venta directa en efectivo a Highlander. No hay comisión de listado y cubrimos los costos de cierre estándar." },
  { q: "¿Qué tan rápido pueden cerrar?", a: "Si el título está limpio, a menudo podemos cerrar en tan solo 7 días. Tú eliges la fecha." },
  { q: "¿Atienden ejecución hipotecaria, herencia o divorcio?", a: "Sí. Revisamos esas situaciones con calma. No somos abogados; si necesitas consejo legal, habla con un abogado de Arizona." },
];

export const metadata: Metadata = pageMetadata({
  title: "Compramos Casas en Cash en Arizona | Highlander REI",
  description:
    "Vendemos un proceso claro para dueños de casa en Phoenix, el West Valley y Tucson: oferta en efectivo, sin comisiones ni reparaciones, y cierre a tu ritmo. Llama al (480) 919-2344.",
  path: "/es/vender-casa-rapido-arizona",
  locale: "es_US",
  languages: SELLER_HREFLANG,
});

export default function SpanishSellerPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Inicio", path: "/" },
          { name: "Vender", path: "/sell" },
          { name: "Compramos casas en cash en Arizona", path: "/es/vender-casa-rapido-arizona" },
        ])}
      />
      <JsonLd data={faqPageJsonLd(SPANISH_FAQS, "es-US")} />
      <SpanishSellerView faqs={SPANISH_FAQS} />
    </>
  );
}
