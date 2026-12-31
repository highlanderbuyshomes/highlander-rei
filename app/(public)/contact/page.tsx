import type { Metadata } from "next";
import SubpageSeo from "@/components/seo/SubpageSeo";
import ContactView from "./ContactView";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Contact Us | Highlander REI",
  description: "Selling, buying, investing or an agent with a deal in Arizona? Send Highlander REI your details and we'll reach out within 24 hours.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <>
      <SubpageSeo crumbs={[{ name: "Home", path: "/" }, { name: "Contact", path: "/contact" }]} />
      <ContactView />
    </>
  );
}
