import type { Metadata } from "next";
import JsonLd from "@/components/seo/JsonLd";
import HomeView from "./HomeView";
import { HOME_FAQS } from "./page-seo";
import { faqPageJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata, SELLER_HREFLANG } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Sell Your House Fast in Phoenix & Arizona | Highlander REI",
  description:
    "Get a fair cash offer in 24 hours. Highlander REI buys houses as-is across the Phoenix metro and Tucson — no repairs, no commissions, close on your timeline.",
  path: "/",
  languages: SELLER_HREFLANG,
});

export default function HomePage() {
  return (
    <>
      <JsonLd data={faqPageJsonLd(HOME_FAQS)} />
      <HomeView />
    </>
  );
}
