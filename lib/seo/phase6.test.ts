import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import sitemap from "@/app/sitemap";
import { CITY_SITUATION_PAGES } from "./city-situations";
import { SELLER_GUIDES } from "./guides";
import { HREFLANG_PAIRS, hreflangFor } from "./hreflang";
import { ALL_LANDING_PAGES } from "./landings";
import { ARIZONA_PUBLIC_PATHS } from "./public-routes";
import { SPANISH_SELLER_GUIDES } from "./spanish-guides";

function walk(dir: string, files: string[] = []) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, files);
    else if (/\.(ts|tsx)$/.test(entry) && !entry.endsWith(".test.ts")) files.push(full);
  }
  return files;
}

function publicLinkCorpus(): string {
  const roots = [path.resolve("app/(public)"), path.resolve("components")];
  return roots.flatMap((root) => walk(root)).map((file) => readFileSync(file, "utf8")).join("\n");
}

describe("Phase 6 Arizona SEO routes", () => {
  it("builds 12 distinct city-by-situation pages", () => {
    expect(CITY_SITUATION_PAGES).toHaveLength(12);
    const paths = new Set(CITY_SITUATION_PAGES.map((page) => page.path));
    expect(paths.size).toBe(12);
    for (const page of CITY_SITUATION_PAGES) {
      expect(page.faqs.length).toBeGreaterThan(2);
      expect(page.sections.length).toBeGreaterThan(2);
      expect(page.localContext.length).toBeGreaterThan(180);
      expect(page.disclaimer).toMatch(/not legal/i);
      expect(page.path).toBe(`/sell/${page.citySlug}/${page.situationSlug}`);
    }
    const contexts = CITY_SITUATION_PAGES.map((page) => page.localContext);
    expect(new Set(contexts).size).toBe(12);
  });

  it("keeps Spanish guides informational and paired to English counterparts", () => {
    expect(SPANISH_SELLER_GUIDES).toHaveLength(3);
    for (const guide of SPANISH_SELLER_GUIDES) {
      expect(guide.disclaimer).toMatch(/no es consejo legal/i);
      expect(hreflangFor(guide.path)?.["en-US"]).toBe(guide.englishPath);
      expect(hreflangFor(guide.englishPath)?.["es-US"]).toBe(guide.path);
    }
  });

  it("lists every public Arizona route in the sitemap", async () => {
    const urls = (await sitemap()).map((entry) => entry.url);
    for (const route of ARIZONA_PUBLIC_PATHS) {
      expect(urls, route).toContain(route === "/" ? "https://highlanderrei.com" : `https://highlanderrei.com${route}`);
    }
  });

  it("has no orphan public Arizona routes", () => {
    const corpus = publicLinkCorpus();
    const collectionLinked = new Set<string>();
    if (corpus.includes("ALL_CITY_PAGES") || corpus.includes("ALL_LANDING_PAGES")) {
      for (const page of ALL_LANDING_PAGES) collectionLinked.add(page.path);
    }
    if (corpus.includes("ALL_SITUATION_PAGES")) {
      for (const page of ALL_LANDING_PAGES.filter((item) => item.kind === "situation")) collectionLinked.add(page.path);
    }
    if (corpus.includes("SELLER_GUIDES")) {
      for (const guide of SELLER_GUIDES) collectionLinked.add(guide.path);
    }
    if (corpus.includes("CITY_SITUATION_PAGES")) {
      for (const page of CITY_SITUATION_PAGES) collectionLinked.add(page.path);
    }
    if (corpus.includes("SPANISH_SELLER_GUIDES")) {
      for (const guide of SPANISH_SELLER_GUIDES) collectionLinked.add(guide.path);
    }
    const orphans = ARIZONA_PUBLIC_PATHS.filter((route) => {
      if (route === "/") return false;
      if (collectionLinked.has(route)) return false;
      return !corpus.includes(`href="${route}"`) && !corpus.includes(`href: "${route}"`) && !corpus.includes(`"${route}"`);
    });
    expect(orphans).toEqual([]);
  });

  it("declares reciprocal en-US / es-US hreflang pairs", () => {
    for (const pair of HREFLANG_PAIRS) {
      const languages = hreflangFor(pair.en);
      expect(languages).toEqual({
        "en-US": pair.en,
        "es-US": pair.es,
        "x-default": pair.en,
      });
      expect(hreflangFor(pair.es)).toEqual(languages);
    }
  });

  it("keeps canonicals on the new Phase 6 route files", () => {
    const files = [
      "app/(public)/sell/calculator/page.tsx",
      "app/(public)/es/calculadora-vender-casa/page.tsx",
      "app/(public)/es/oferta-en-efectivo/page.tsx",
      "app/(public)/es/guias/page.tsx",
      "app/(public)/es/guias/[slug]/page.tsx",
      "app/(public)/sell/[slug]/[situation]/page.tsx",
      "app/(public)/sell/cash/layout.tsx",
    ];
    for (const file of files) {
      const source = readFileSync(path.resolve(file), "utf8");
      expect(source).toContain("pageMetadata");
      expect(source).toMatch(/path:/);
    }
    expect(readFileSync(path.resolve("app/(public)/sell/calculator/page.tsx"), "utf8")).toContain('path: PATH');
    expect(readFileSync(path.resolve("app/(public)/sell/calculator/page.tsx"), "utf8")).toContain("hreflangFor");
    expect(readFileSync(path.resolve("app/(public)/es/oferta-en-efectivo/page.tsx"), "utf8")).toContain("hreflangFor");
    expect(readFileSync(path.resolve("app/(public)/sell/[slug]/[situation]/page.tsx"), "utf8")).toContain("path: page.path");
  });
});
