import JsonLd from "./JsonLd";
import { breadcrumbJsonLd, type Crumb, type FaqItem, faqPageJsonLd } from "@/lib/seo/jsonld";

export default function SubpageSeo({ crumbs, faqs }: { crumbs: Crumb[]; faqs?: FaqItem[] }) {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(crumbs)} />
      {faqs && faqs.length > 0 ? <JsonLd data={faqPageJsonLd(faqs)} /> : null}
    </>
  );
}
