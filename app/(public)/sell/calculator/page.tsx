import type { Metadata } from "next";
import JsonLd from "@/components/seo/JsonLd";
import CalculatorView from "@/components/seo/CalculatorView";
import { CALCULATOR_FAQS } from "@/lib/seo/calculator";
import { hreflangFor } from "@/lib/seo/hreflang";
import { breadcrumbJsonLd, faqPageJsonLd, webApplicationJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";

const PATH = "/sell/calculator";

export const metadata: Metadata = pageMetadata({
  title: "Cash Offer vs. Listing Net Proceeds Calculator | Highlander REI",
  description:
    "Compare an illustrative Arizona cash sale with a traditional Maricopa County listing. Edit repairs, commissions, closing costs, concessions, and holding costs. Estimates only, not financial advice.",
  path: PATH,
  languages: hreflangFor(PATH),
});

export default function CalculatorPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Sell", path: "/sell" },
          { name: "Cash vs. listing calculator", path: PATH },
        ])}
      />
      <JsonLd
        data={webApplicationJsonLd({
          name: "Cash Offer vs. Traditional Listing Net Proceeds Calculator",
          description: "Illustrative Arizona calculator comparing cash-sale and listing net proceeds.",
          path: PATH,
          inLanguage: "en-US",
        })}
      />
      <JsonLd data={faqPageJsonLd(CALCULATOR_FAQS.en, "en-US")} />
      <CalculatorView lang="en" />
    </>
  );
}
