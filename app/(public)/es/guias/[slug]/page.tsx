import type { Metadata } from "next";
import { notFound } from "next/navigation";
import JsonLd from "@/components/seo/JsonLd";
import SpanishGuideView from "@/components/seo/SpanishGuideView";
import { hreflangFor } from "@/lib/seo/hreflang";
import { articleJsonLd, breadcrumbJsonLd, faqPageJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";
import { getSpanishSellerGuide, SPANISH_SELLER_GUIDES } from "@/lib/seo/spanish-guides";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return SPANISH_SELLER_GUIDES.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const guide = getSpanishSellerGuide(slug);
  if (!guide) return {};
  return pageMetadata({
    title: guide.title,
    description: guide.description,
    path: guide.path,
    locale: "es_US",
    languages: hreflangFor(guide.path),
  });
}

export default async function SpanishSellerGuidePage({ params }: Props) {
  const { slug } = await params;
  const guide = getSpanishSellerGuide(slug);
  if (!guide) notFound();

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Inicio", path: "/" },
          { name: "Guías en español", path: "/es/guias" },
          { name: guide.h1, path: guide.path },
        ])}
      />
      <JsonLd data={articleJsonLd({ title: guide.h1, description: guide.description, path: guide.path, inLanguage: "es-US" })} />
      <JsonLd data={faqPageJsonLd(guide.faqs, "es-US")} />
      <SpanishGuideView guide={guide} />
    </>
  );
}
