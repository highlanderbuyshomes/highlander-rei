import type { MetadataRoute } from "next";
import { CITY_SITUATION_PAGES } from "@/lib/seo/city-situations";
import { SELLER_GUIDES } from "@/lib/seo/guides";
import { ALL_LANDING_PAGES } from "@/lib/seo/landings";
import { PUBLIC_STATIC_PATHS, SITE_URL } from "@/lib/seo/site";
import { SPANISH_SELLER_GUIDES } from "@/lib/seo/spanish-guides";

async function publicHomeListingPaths(): Promise<string[]> {
  // /homes is a private, tokenized buyer feed and is not a public listing index.
  // Keep a safe fallback so a future public query cannot break the sitemap build.
  try {
    return [];
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticEntries = PUBLIC_STATIC_PATHS.map((path) => ({
    url: path === "/" ? SITE_URL : `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency: path === "/" ? ("weekly" as const) : ("monthly" as const),
    priority: path === "/" ? 1 : path.startsWith("/sell") ? 0.8 : 0.6,
  }));

  const landingEntries = ALL_LANDING_PAGES.map((page) => ({
    url: `${SITE_URL}${page.path}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const guideEntries = SELLER_GUIDES.map((guide) => ({
    url: `${SITE_URL}${guide.path}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.65,
  }));

  const citySituationEntries = CITY_SITUATION_PAGES.map((page) => ({
    url: `${SITE_URL}${page.path}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.68,
  }));

  const spanishGuideEntries = SPANISH_SELLER_GUIDES.map((guide) => ({
    url: `${SITE_URL}${guide.path}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.64,
  }));

  const listingPaths = await publicHomeListingPaths();
  const listingEntries = listingPaths.map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency: "daily" as const,
    priority: 0.5,
  }));

  return [...staticEntries, ...landingEntries, ...guideEntries, ...citySituationEntries, ...spanishGuideEntries, ...listingEntries];
}
