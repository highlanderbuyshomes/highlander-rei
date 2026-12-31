import type { Metadata } from "next";
import JsonLd from "@/components/seo/JsonLd";
import HowItWorksView from "./HowItWorksView";
import { breadcrumbJsonLd, faqPageJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";

const FAQS = [
  { q: "How does a Highlander cash offer work in Arizona?", a: "You share the property address and a few details. We review the house, make a cash offer, and if you accept, title and escrow handle the Arizona closing. You pick the date." },
  { q: "Do I pay agent commissions or repair costs?", a: "Not on a direct cash sale to Highlander. There is no listing commission, and we buy as-is. Known liens and payoffs are handled at closing through title." },
  { q: "How fast can we close?", a: "If title is clean, we can often close in as little as 7 days. Most cash sales land in the 14–21 day range, or later if you need more time." },
  { q: "What happens at an Arizona title and escrow closing?", a: "The title company confirms ownership, orders payoffs, prepares the deed, and holds funds until the transfer is ready. You sign, the deed records, and proceeds are disbursed." },
  { q: "Is a cash offer always better than listing with an agent?", a: "No. If the house is updated and you have time, listing may net more. A cash offer is usually the simpler path when you need speed, certainty, or an as-is sale." },
];

export const metadata: Metadata = pageMetadata({
  title: "How Our Arizona Cash Offer Works | Highlander REI",
  description:
    "See the 3-step Highlander cash offer timeline, what happens at Arizona title and escrow closing, and how a cash sale compares with a traditional agent listing.",
  path: "/how-it-works",
});

export default function HowItWorksPage() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "How it works", path: "/how-it-works" }])} />
      <JsonLd data={faqPageJsonLd(FAQS)} />
      <HowItWorksView faqs={FAQS} />
    </>
  );
}
