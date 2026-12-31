import { ARIZONA_CITIES, LEGAL_NAME, SITE_CONTACT, SITE_NAME, SITE_URL } from "./site";

export type FaqItem = { q: string; a: string };
export type Crumb = { name: string; path: string };

export function localBusinessJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": ["RealEstateAgent", "LocalBusiness"],
    "@id": `${SITE_URL}/#business`,
    name: LEGAL_NAME,
    alternateName: SITE_NAME,
    url: SITE_URL,
    telephone: SITE_CONTACT.telephoneE164,
    email: SITE_CONTACT.email,
    image: `${SITE_URL}/brand/highlanderrei-logo.png`,
    logo: `${SITE_URL}/brand/highlanderrei-logo.png`,
    priceRange: "$$",
    address: {
      "@type": "PostalAddress",
      addressLocality: "Phoenix",
      addressRegion: "AZ",
      addressCountry: "US",
    },
    areaServed: [
      { "@type": "State", name: "Arizona" },
      { "@type": "AdministrativeArea", name: "Phoenix Metropolitan Area" },
      ...ARIZONA_CITIES.map((name) => ({ "@type": "City", name, containedInPlace: { "@type": "State", name: "Arizona" } })),
    ],
    contactPoint: {
      "@type": "ContactPoint",
      telephone: SITE_CONTACT.telephoneE164,
      email: SITE_CONTACT.email,
      contactType: "customer service",
      areaServed: "AZ",
      availableLanguage: ["English", "Spanish"],
    },
  };
}

export function faqPageJsonLd(items: FaqItem[], inLanguage?: string) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    ...(inLanguage ? { inLanguage } : {}),
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}

export function articleJsonLd(input: {
  title: string;
  description: string;
  path: string;
  datePublished?: string;
  inLanguage?: string;
}) {
  const url = `${SITE_URL}${input.path}`;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: input.title,
    description: input.description,
    datePublished: input.datePublished ?? "2026-12-31",
    dateModified: input.datePublished ?? "2026-12-31",
    ...(input.inLanguage ? { inLanguage: input.inLanguage } : {}),
    author: { "@type": "Organization", name: LEGAL_NAME, url: SITE_URL },
    publisher: {
      "@type": "Organization",
      name: LEGAL_NAME,
      url: SITE_URL,
      logo: { "@type": "ImageObject", url: `${SITE_URL}/brand/highlanderrei-logo.png` },
    },
    mainEntityOfPage: url,
    url,
  };
}

export function webApplicationJsonLd(input: {
  name: string;
  description: string;
  path: string;
  inLanguage: string;
}) {
  const url = `${SITE_URL}${input.path}`;
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: input.name,
    description: input.description,
    url,
    applicationCategory: "FinanceApplication",
    operatingSystem: "Any",
    inLanguage: input.inLanguage,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@type": "Organization", name: LEGAL_NAME, url: SITE_URL },
  };
}

export function howToJsonLd(input: {
  name: string;
  description: string;
  path: string;
  steps: { name: string; text: string }[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: input.name,
    description: input.description,
    url: `${SITE_URL}${input.path}`,
    step: input.steps.map((step, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      name: step.name,
      text: step.text,
    })),
  };
}

export function breadcrumbJsonLd(crumbs: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: crumb.path === "/" ? SITE_URL : `${SITE_URL}${crumb.path}`,
    })),
  };
}
