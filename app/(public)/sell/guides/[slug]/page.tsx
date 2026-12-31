import type { Metadata } from "next";
import { notFound } from "next/navigation";
import JsonLd from "@/components/seo/JsonLd";
import GuideView from "@/components/seo/GuideView";
import { articleJsonLd, breadcrumbJsonLd, faqPageJsonLd, howToJsonLd } from "@/lib/seo/jsonld";
import { getSellerGuide, SELLER_GUIDES } from "@/lib/seo/guides";
import { hreflangFor } from "@/lib/seo/hreflang";
import { pageMetadata } from "@/lib/seo/metadata";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return SELLER_GUIDES.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const guide = getSellerGuide(slug);
  if (!guide) return {};
  return pageMetadata({
    title: guide.title,
    description: guide.description,
    path: guide.path,
    languages: hreflangFor(guide.path),
  });
}

export default async function SellerGuidePage({ params }: Props) {
  const { slug } = await params;
  const guide = getSellerGuide(slug);
  if (!guide) notFound();

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Sell", path: "/sell" },
          { name: "Arizona seller guides", path: "/sell/guides" },
          { name: guide.h1, path: guide.path },
        ])}
      />
      <JsonLd data={articleJsonLd({ title: guide.h1, description: guide.description, path: guide.path })} />
      {guide.howTo ? <JsonLd data={howToJsonLd({ ...guide.howTo, path: guide.path })} /> : null}
      <JsonLd data={faqPageJsonLd(guide.faqs)} />
      <GuideView guide={guide} />
    </>
  );
}
