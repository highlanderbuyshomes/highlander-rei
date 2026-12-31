import { CITY_SITUATION_PAGES } from "./city-situations";
import { SELLER_GUIDES } from "./guides";
import { ALL_LANDING_PAGES } from "./landings";
import { PUBLIC_STATIC_PATHS } from "./site";
import { SPANISH_SELLER_GUIDES } from "./spanish-guides";

export const ARIZONA_PUBLIC_PATHS = [
  ...PUBLIC_STATIC_PATHS,
  ...ALL_LANDING_PAGES.map((page) => page.path),
  ...SELLER_GUIDES.map((guide) => guide.path),
  ...CITY_SITUATION_PAGES.map((page) => page.path),
  ...SPANISH_SELLER_GUIDES.map((guide) => guide.path),
] as const;

export const ARIZONA_SEO_PATHS = ARIZONA_PUBLIC_PATHS.filter(
  (path) =>
    path.startsWith("/sell") ||
    path.startsWith("/es/") ||
    path === "/" ||
    path === "/how-it-works",
);
