import type { Metadata } from "next";
import { notFound } from "next/navigation";
import JsonLd from "@/components/seo/JsonLd";
import LandingView from "@/components/seo/LandingView";
import { breadcrumbJsonLd, faqPageJsonLd } from "@/lib/seo/jsonld";
import { getLandingPage, LANDING_SLUGS, RESERVED_SELL_SLUGS } from "@/lib/seo/landings";
import { pageMetadata } from "@/lib/seo/metadata";
import { faqsForLang } from "@/lib/seo/types";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return LANDING_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = getLandingPage(slug);
  if (!page) return {};
  return pageMetadata({
    title: page.title.en,
    description: page.description.en,
    path: page.path,
  });
}

export default async function SellLandingPage({ params }: Props) {
  const { slug } = await params;
  if (RESERVED_SELL_SLUGS.has(slug)) notFound();
  const page = getLandingPage(slug);
  if (!page) notFound();

  const crumbs = [
    { name: "Home", path: "/" },
    { name: "Sell", path: "/sell" },
    page.kind === "city"
      ? { name: "Arizona service areas", path: "/sell/areas" }
      : { name: "Seller situations", path: "/sell/situations" },
    { name: page.name.en, path: page.path },
  ];

  return (
    <>
      <JsonLd data={breadcrumbJsonLd(crumbs)} />
      <JsonLd data={faqPageJsonLd(faqsForLang(page, "en"))} />
      <LandingView page={page} />
    </>
  );
}
