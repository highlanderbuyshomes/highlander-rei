import type { Metadata } from "next";
import SubpageSeo from "@/components/seo/SubpageSeo";
import { hreflangFor } from "@/lib/seo/hreflang";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Sell Your House for Cash in Arizona | Highlander REI",
  description:
    "Get a fair cash offer on an Arizona house in any condition. No repairs, no commissions, close in as little as 7 days across the Phoenix metro and Tucson.",
  path: "/sell/cash",
  languages: hreflangFor("/sell/cash"),
});

const CASH_FAQS = [
  { q: "How do you determine your cash offer?", a: "We look at recent comparable sales in your area, current market conditions, and the property's condition. Our goal is to give you a fair offer — one that reflects the real value of your home without the cost and time of repairs and listing." },
  { q: "Is the offer really with no fees?", a: "Yes. There are no agent commissions, no closing costs charged to you, and no surprise deductions. The number we offer is the number you get. We handle our own costs separately." },
  { q: "What if my house needs major repairs?", a: "That's exactly what we're built for. We buy houses as-is — including homes with foundation issues, roof damage, outdated electrical, fire or water damage, and more. The condition of your home doesn't affect our ability to close." },
  { q: "How fast can you actually close?", a: "In some cases we can close in 7 days. Most transactions close in 14–21 days. The timeline depends on clear title and your schedule — we'll work around what works for you." },
  { q: "Do I need to clean out the house?", a: "No. Leave whatever you can't take. Furniture, personal items, old belongings — we handle the cleanout after closing. You take what you want and leave the rest." },
  { q: "What markets do you buy in?", a: "We buy homes across the Phoenix, AZ metro (Maricopa County and surrounding areas) and in Tucson. Any age, any condition." },
];

export default function CashLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SubpageSeo
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Sell", path: "/sell" },
          { name: "Cash offer", path: "/sell/cash" },
        ]}
        faqs={CASH_FAQS}
      />
      {children}
    </>
  );
}
