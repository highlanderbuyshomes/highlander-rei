import type { Metadata } from "next";
import SubpageSeo from "@/components/seo/SubpageSeo";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Find a Home in Arizona | Highlander REI",
  description:
    "Looking in Phoenix, the East Valley, or Tucson? Highlander REI can connect you with trusted agents and off-market inventory across Arizona.",
  path: "/buy/find-home",
});

export default function FindHomeLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SubpageSeo
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Buy", path: "/buy" },
          { name: "Find a home", path: "/buy/find-home" },
        ]}
      />
      {children}
    </>
  );
}
