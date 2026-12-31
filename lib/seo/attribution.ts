import { OFFER_PATH, SPANISH_OFFER_PATH } from "./site";

export const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
export type UtmKey = (typeof UTM_KEYS)[number];
export type UtmParams = Partial<Record<UtmKey, string>>;

const SAFE_SLUG = /^[a-z0-9-]{1,80}$/;
const SAFE_PATH = /^\/[a-z0-9/_-]{0,120}$/;

export function sanitizeSlug(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const slug = value.trim().toLowerCase();
  return SAFE_SLUG.test(slug) ? slug : null;
}

export function sanitizeLandingPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const path = value.trim();
  return SAFE_PATH.test(path) ? path : null;
}

export function readUtmParams(search: string | URLSearchParams): UtmParams {
  const params = typeof search === "string" ? new URLSearchParams(search.startsWith("?") ? search.slice(1) : search) : search;
  const utm: UtmParams = {};
  for (const key of UTM_KEYS) {
    const value = params.get(key)?.trim();
    if (value) utm[key] = value.slice(0, 120);
  }
  return utm;
}

export function seoLeadSource(slug: string | null): string {
  return slug ? `highlander-rei/seo/${slug}` : "highlander-rei/contact";
}

export function attributionLines(input: {
  landing?: string | null;
  sourceSlug?: string | null;
  utm?: UtmParams;
}): string[] {
  const lines: string[] = [];
  if (input.landing) lines.push(`Landing: ${input.landing}`);
  if (input.sourceSlug) lines.push(`SEO source: ${input.sourceSlug}`);
  if (input.utm) {
    for (const key of UTM_KEYS) {
      if (input.utm[key]) lines.push(`${key}: ${input.utm[key]}`);
    }
  }
  return lines;
}

export function buildOfferUrl(input: {
  address?: string;
  landing?: string;
  sourceSlug?: string;
  utm?: UtmParams;
}): string {
  const params = new URLSearchParams();
  const address = input.address?.trim();
  if (address) params.set("address", address);
  if (input.landing) params.set("landing", input.landing);
  if (input.sourceSlug) params.set("source", `seo-${input.sourceSlug}`);

  const utm = input.utm ?? {};
  params.set("utm_source", utm.utm_source || "highlanderrei");
  params.set("utm_medium", utm.utm_medium || "seo");
  params.set("utm_campaign", utm.utm_campaign || "arizona-seo");
  params.set("utm_content", utm.utm_content || input.landing || input.sourceSlug || "seo-landing");
  if (utm.utm_term) params.set("utm_term", utm.utm_term);
  const offerPath = input.landing?.startsWith("/es/") ? SPANISH_OFFER_PATH : OFFER_PATH;
  return `${offerPath}?${params.toString()}#cash-offer-form`;
}
