import { adminSans, adminSerif } from "../fonts";
import "./brand.css";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import LeadConnectorWidget from "@/components/LeadConnectorWidget";
import { LanguageProvider } from "@/lib/LanguageContext";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>
      <div className={`hl-public ${adminSans.variable} ${adminSerif.variable}`}>
        <Nav />
        <main style={{ flex: 1 }}>{children}</main>
        <Footer />
      </div>
      <LeadConnectorWidget />
    </LanguageProvider>
  );
}
