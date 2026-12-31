import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { breadcrumbJsonLd, faqPageJsonLd, localBusinessJsonLd } from "./jsonld";
import { ALL_CITY_PAGES, ALL_LANDING_PAGES, ALL_SITUATION_PAGES, getLandingPage } from "./landings";
import { PUBLIC_STATIC_PATHS } from "./site";

function walk(dir: string, files: string[] = []) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, files);
    else if (/\.(ts|tsx)$/.test(entry) && !entry.endsWith(".test.ts")) files.push(full);
  }
  return files;
}

describe("Arizona SEO foundations", () => {
  it("declares crawl rules and the production sitemap", () => {
    const result = robots();
    expect(result.sitemap).toBe("https://highlanderrei.com/sitemap.xml");
    const rules = Array.isArray(result.rules) ? result.rules[0] : result.rules;
    expect(rules.allow).toBe("/");
    expect(rules.disallow).toEqual(["/admin", "/api", "/playground", "/sign"]);
  });

  it("lists public static routes and every Arizona landing page", async () => {
    const entries = await sitemap();
    const urls = entries.map((entry) => entry.url);
    for (const route of PUBLIC_STATIC_PATHS) {
      expect(urls).toContain(route === "/" ? "https://highlanderrei.com" : `https://highlanderrei.com${route}`);
    }
    for (const page of ALL_LANDING_PAGES) {
      expect(urls).toContain(`https://highlanderrei.com${page.path}`);
    }
    expect(urls.some((url) => url.includes("/homes/"))).toBe(false);
    expect(urls.some((url) => url.includes("/admin"))).toBe(false);
  });

  it("covers the requested Arizona cities and seller situations", () => {
    expect(ALL_CITY_PAGES.map((page) => page.slug)).toEqual([
      "phoenix",
      "mesa",
      "scottsdale",
      "chandler",
      "gilbert",
      "glendale",
      "tempe",
      "peoria",
      "tucson",
    ]);
    expect(ALL_SITUATION_PAGES.map((page) => page.slug)).toEqual([
      "foreclosure",
      "inherited-property",
      "divorce",
      "behind-on-payments",
      "problem-tenants",
      "sell-as-is",
    ]);
    expect(getLandingPage("phoenix")?.faqs.length).toBeGreaterThan(2);
    expect(getLandingPage("foreclosure")?.kind).toBe("situation");
  });

  it("emits LocalBusiness schema for Arizona only", () => {
    const schema = localBusinessJsonLd();
    const serialized = JSON.stringify(schema);
    expect(schema["@type"]).toEqual(["RealEstateAgent", "LocalBusiness"]);
    expect(schema.telephone).toBe("+14809192344");
    expect(schema.email).toBe("invest@highlanderrei.com");
    expect(serialized).toContain("Arizona");
    expect(serialized).not.toMatch(/Dallas|Texas/);
  });

  it("builds FAQ and breadcrumb schema", () => {
    const faq = faqPageJsonLd([{ q: "Do you buy as-is?", a: "Yes." }]);
    expect(faq["@type"]).toBe("FAQPage");
    const crumbs = breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Sell", path: "/sell" },
    ]);
    expect(crumbs.itemListElement).toHaveLength(2);
    expect(crumbs.itemListElement[1].item).toBe("https://highlanderrei.com/sell");
  });

  it("keeps Dallas out of public marketing copy", () => {
    const roots = [
      path.resolve("app/(public)"),
      path.resolve("components"),
      path.resolve("lib/seo"),
      path.resolve("app/layout.tsx"),
    ];
    const files = roots.flatMap((root) => (statSync(root).isDirectory() ? walk(root) : [root]));
    const offenders = files.filter((file) => /Dallas|dallas-tx|DFW/.test(readFileSync(file, "utf8")));
    expect(offenders).toEqual([]);
  });
});
