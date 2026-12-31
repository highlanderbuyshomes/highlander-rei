import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { breadcrumbJsonLd, faqPageJsonLd, localBusinessJsonLd } from "./jsonld";
import { SELLER_GUIDES } from "./guides";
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
    const rules = Array.isArray(result.rules) ? result.rules : [result.rules];
    expect(rules[0]?.allow).toBe("/");
    expect(rules[0]?.disallow).toEqual(["/admin", "/api", "/playground", "/sign"]);
    const aiRule = rules.find((rule) => Array.isArray(rule.userAgent) && rule.userAgent.includes("GPTBot"));
    expect(aiRule?.userAgent).toEqual(["GPTBot", "OAI-SearchBot", "ClaudeBot", "PerplexityBot"]);
    expect(aiRule?.allow).toBe("/");
    expect(aiRule?.disallow).toEqual(["/admin", "/api", "/playground", "/sign"]);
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
    expect(urls).toContain("https://highlanderrei.com/sell/guides");
    for (const guide of SELLER_GUIDES) {
      expect(urls).toContain(`https://highlanderrei.com${guide.path}`);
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
      "surprise",
      "avondale",
      "goodyear",
      "buckeye",
      "laveen",
      "south-phoenix",
      "apache-junction",
    ]);
    expect(getLandingPage("surprise")?.faqs.length).toBeGreaterThan(2);
    expect(getLandingPage("south-phoenix")?.kind).toBe("city");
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

  it("publishes llms.txt with Arizona offer details and key URLs", () => {
    const text = readFileSync(path.resolve("public/llms.txt"), "utf8");
    expect(text).toContain("Highlander REI LLC");
    expect(text).toContain("(480) 919-2344");
    expect(text).toContain("invest@highlanderrei.com");
    expect(text).toContain("https://highlanderrei.com/sell/phoenix");
    expect(text).toContain("https://highlanderrei.com/sell/tucson");
    expect(text).toContain("https://highlanderrei.com/sell/guides/arizona-foreclosure-timeline");
    expect(text).toContain("https://highlanderrei.com/sell/surprise");
    expect(text).toContain("https://highlanderrei.com/how-it-works");
    expect(text).toContain("https://highlanderrei.com/es/vender-casa-rapido-arizona");
    expect(text).toContain("Arizona only");
    expect(text).not.toMatch(/Dallas|Texas/);
  });

  it("keeps buy and invest metadata distinct from the homepage", () => {
    const buy = readFileSync(path.resolve("app/(public)/buy/layout.tsx"), "utf8");
    const invest = readFileSync(path.resolve("app/(public)/invest/layout.tsx"), "utf8");
    const home = readFileSync(path.resolve("app/(public)/page.tsx"), "utf8");
    expect(buy).toContain("Buy or Invest in Arizona Real Estate");
    expect(invest).toContain("Invest in Arizona Real Estate Flips");
    expect(home).toContain("Sell Your House Fast in Phoenix & Arizona");
    expect(buy).not.toContain("Sell Your House Fast in Phoenix & Arizona");
    expect(invest).not.toContain("Sell Your House Fast in Phoenix & Arizona");
  });

  it("has no public nav or footer links to private /homes routes", () => {
    const files = [path.resolve("components/Nav.tsx"), path.resolve("components/Footer.tsx")];
    for (const file of files) {
      expect(readFileSync(file, "utf8")).not.toMatch(/href=["']\/homes/);
    }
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
