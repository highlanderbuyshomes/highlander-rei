"use client";

import { usePathname } from "next/navigation";
import { useLanguage } from "@/lib/LanguageContext";
import { buildOfferUrl, readUtmParams } from "@/lib/seo/attribution";
import { CASH_OFFER_ADDRESS_ID, CASH_OFFER_FORM_ID, isSellerPath, sellerSourceFromPath } from "@/lib/seo/seller-pages";
import { CONTACT } from "@/lib/site/contact";

export default function MobileSellerCta() {
  const pathname = usePathname();
  const { lang: siteLang } = useLanguage();
  if (!isSellerPath(pathname)) return null;
  const lang = pathname.startsWith("/es/") ? "es" : siteLang;

  const copy =
    lang === "es"
      ? { call: `Llamar ${CONTACT.phone}`, offer: "Quiero mi oferta", bar: "Acciones para vender en Arizona" }
      : { call: `Call ${CONTACT.phone}`, offer: "Get My Cash Offer", bar: "Arizona seller actions" };

  function goToOffer() {
    const form = document.getElementById(CASH_OFFER_FORM_ID);
    const input = document.getElementById(CASH_OFFER_ADDRESS_ID) as HTMLInputElement | null;
    if (form) {
      form.scrollIntoView({ behavior: "smooth", block: "center" });
      window.setTimeout(() => input?.focus({ preventScroll: true }), 250);
      return;
    }
    const { landing, sourceSlug } = sellerSourceFromPath(pathname);
    window.location.assign(
      buildOfferUrl({
        landing,
        sourceSlug,
        utm: readUtmParams(window.location.search),
      }),
    );
  }

  return (
    <div className="mobile-seller-cta" role="region" aria-label={copy.bar}>
      <a className="mobile-seller-cta-call" href={CONTACT.phoneHref}>
        {copy.call}
      </a>
      <button type="button" className="mobile-seller-cta-offer" onClick={goToOffer}>
        {copy.offer}
      </button>
    </div>
  );
}
