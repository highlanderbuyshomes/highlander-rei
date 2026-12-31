import type { Metadata } from "next";
import SubpageSeo from "@/components/seo/SubpageSeo";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Flex Equity Program in Arizona | Highlander REI",
  description:
    "Sell for more without doing the work. We repair, stage, and list Arizona homes, then you walk away with more than a typical cash offer.",
  path: "/sell/flex",
});

export default function FlexLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SubpageSeo
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Sell", path: "/sell" },
          { name: "Flex Equity", path: "/sell/flex" },
        ]}
      />
      {children}
    </>
  );
}
