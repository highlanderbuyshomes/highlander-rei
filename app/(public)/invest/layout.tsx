import type { Metadata } from "next";
import SubpageSeo from "@/components/seo/SubpageSeo";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Invest in Arizona Real Estate Flips | Highlander REI",
  description:
    "Partner with Highlander on property flips in Phoenix and across Arizona. We source the deal, run the rehab, and manage the sale — you put in the capital and earn a share of the profits.",
  path: "/invest",
});

export default function InvestLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SubpageSeo crumbs={[{ name: "Home", path: "/" }, { name: "Invest", path: "/invest" }]} />
      {children}
    </>
  );
}
