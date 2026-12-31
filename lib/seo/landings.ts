import { CITY_PAGES } from "./cities";
import { MORE_CITY_PAGES } from "./cities-more";
import { PHASE4_CITY_PAGES } from "./cities-phase4";
import { SUBMARKET_CITY_PAGES } from "./cities-submarkets";
import { SITUATION_PAGES } from "./situations";
import { MORE_SITUATION_PAGES } from "./situations-more";
import type { LandingPageContent } from "./types";

export const ALL_CITY_PAGES: LandingPageContent[] = [...CITY_PAGES, ...MORE_CITY_PAGES, ...SUBMARKET_CITY_PAGES, ...PHASE4_CITY_PAGES];
export const ALL_SITUATION_PAGES: LandingPageContent[] = [...SITUATION_PAGES, ...MORE_SITUATION_PAGES];
export const ALL_LANDING_PAGES: LandingPageContent[] = [...ALL_CITY_PAGES, ...ALL_SITUATION_PAGES];

export const LANDING_SLUGS = ALL_LANDING_PAGES.map((page) => page.slug);

export function getLandingPage(slug: string): LandingPageContent | undefined {
  return ALL_LANDING_PAGES.find((page) => page.slug === slug);
}

export function getRelatedPages(page: LandingPageContent): LandingPageContent[] {
  return page.relatedSlugs
    .map((slug) => getLandingPage(slug))
    .filter((item): item is LandingPageContent => Boolean(item));
}

export const RESERVED_SELL_SLUGS = new Set(["cash", "flex", "areas", "situations", "guides", "calculator"]);
