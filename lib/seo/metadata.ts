import type { Metadata } from "next";
import { SITE_NAME, SITE_URL } from "./site";

type PageMetaInput = {
  title: string;
  description: string;
  path: string;
  index?: boolean;
  locale?: "en_US" | "es_US";
  languages?: Record<string, string>;
};

export const SELLER_HREFLANG = {
  "en-US": "/sell",
  "es-US": "/es/vender-casa-rapido-arizona",
  "x-default": "/sell",
};

export function pageMetadata({ title, description, path, index = true, locale = "en_US", languages }: PageMetaInput): Metadata {
  const canonical = path === "/" ? "/" : path;
  return {
    title,
    description,
    alternates: { canonical, ...(languages ? { languages } : {}) },
    robots: index ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: SITE_NAME,
      locale,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    metadataBase: new URL(SITE_URL),
  };
}

export const noIndexMetadata: Metadata = {
  robots: { index: false, follow: false },
};
