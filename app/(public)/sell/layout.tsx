import type { Metadata } from "next";
import { pageMetadata, SELLER_HREFLANG } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Sell Your Home in Arizona | Highlander REI",
  description:
    "Choose how you sell in Phoenix and across Arizona. Get a fast cash offer in as little as 7 days, or let us invest in your property and get more when it sells — without handling a single repair.",
  path: "/sell",
  languages: SELLER_HREFLANG,
});

export default function SellLayout({ children }: { children: React.ReactNode }) {
  return children;
}
