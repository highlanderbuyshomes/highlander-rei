import type { Metadata } from "next";
import SubpageSeo from "@/components/seo/SubpageSeo";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Arizona Investment Properties | Highlander REI",
  description:
    "Off-market and value-add investment properties in Phoenix, the East Valley, and Tucson. Tell Highlander REI your buy box and we will get to work.",
  path: "/buy/investment-property",
});

export default function InvestmentPropertyLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SubpageSeo
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Buy", path: "/buy" },
          { name: "Investment property", path: "/buy/investment-property" },
        ]}
      />
      {children}
    </>
  );
}
