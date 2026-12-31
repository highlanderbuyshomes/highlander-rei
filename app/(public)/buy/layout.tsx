import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Buy or Invest in Arizona Real Estate | Highlander REI",
  description:
    "Find a home, source an investment property, or partner on a flip in Phoenix and across Arizona with Highlander REI.",
  path: "/buy",
});

export default function BuyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
