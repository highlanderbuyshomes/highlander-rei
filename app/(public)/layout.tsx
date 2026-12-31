import { adminSans, adminSerif } from "../fonts";
import "./brand.css";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import LeadConnectorWidget from "@/components/LeadConnectorWidget";
import JsonLd from "@/components/seo/JsonLd";
import MobileSellerCta from "@/components/seo/MobileSellerCta";
import { LanguageProvider } from "@/lib/LanguageContext";
import { localBusinessJsonLd } from "@/lib/seo/jsonld";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>
      <JsonLd data={localBusinessJsonLd()} />
      <div className={`hl-public ${adminSans.variable} ${adminSerif.variable}`}>
        <Nav />
        <main style={{ flex: 1 }}>{children}</main>
        <Footer />
        <MobileSellerCta />
      </div>
      <LeadConnectorWidget />
    </LanguageProvider>
  );
}
