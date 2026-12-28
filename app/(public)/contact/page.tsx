import type { Metadata } from "next";
import ContactView from "./ContactView";

export const metadata: Metadata = {
  title: "Contact Us | Highlander REI",
  description: "Selling, buying, investing or an agent with a deal? Send Highlander REI your details and we'll reach out within 24 hours.",
};

export default function ContactPage() {
  return <ContactView />;
}
