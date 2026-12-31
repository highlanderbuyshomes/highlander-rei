import type { Metadata } from "next";
import { notFound } from "next/navigation";
import JsonLd from "@/components/seo/JsonLd";
import CitySituationView from "@/components/seo/CitySituationView";
import { CITY_SITUATION_PAGES, getCitySituationPage } from "@/lib/seo/city-situations";
import { breadcrumbJsonLd, faqPageJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";

type Props = { params: Promise<{ slug: string; situation: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return CITY_SITUATION_PAGES.map((page) => ({ slug: page.citySlug, situation: page.situationSlug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, situation } = await params;
  const page = getCitySituationPage(slug, situation);
  if (!page) return {};
  return pageMetadata({
    title: page.title,
    description: page.description,
    path: page.path,
  });
}

export default async function CitySituationLandingPage({ params }: Props) {
  const { slug, situation } = await params;
  const page = getCitySituationPage(slug, situation);
  if (!page) notFound();

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Sell", path: "/sell" },
          { name: "Sell by City", path: "/sell/areas" },
          { name: page.cityName, path: `/sell/${page.citySlug}` },
          { name: `${page.cityName} ${page.situationName}`, path: page.path },
        ])}
      />
      <JsonLd data={faqPageJsonLd(page.faqs)} />
      <CitySituationView page={page} />
    </>
  );
}
