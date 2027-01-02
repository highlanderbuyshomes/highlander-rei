import type { FaqItem } from "./jsonld";

export type Localized = { en: string; es: string };

export type LandingSection = {
  title: Localized;
  body: Localized;
};

export type LandingPageContent = {
  slug: string;
  kind: "city" | "situation";
  path: string;
  name: Localized;
  title: Localized;
  description: Localized;
  h1: Localized;
  eyebrow: Localized;
  intro: Localized;
  localContext: Localized;
  highlights: { title: Localized; body: Localized }[];
  sections: LandingSection[];
  faqs: { q: Localized; a: Localized }[];
  relatedSlugs: string[];
  disclaimer?: Localized;
};

export function faqsForLang(page: LandingPageContent, lang: "en" | "es"): FaqItem[] {
  return page.faqs.map((item) => ({ q: item.q[lang], a: item.a[lang] }));
}
