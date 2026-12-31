import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { breadcrumbJsonLd, faqPageJsonLd, howToJsonLd, localBusinessJsonLd } from "./jsonld";
import { SELLER_GUIDES } from "./guides";
import { isSellerPath, sellerSourceFromPath } from "./seller-pages";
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
    expect(aiRule?.userAgent).toEqual([
      "GPTBot",
      "OAI-SearchBot",
      "ChatGPT-User",
      "ClaudeBot",
      "Claude-SearchBot",
      "Claude-User",
      "Google-Extended",
      "Applebot-Extended",
      "PerplexityBot",
      "Perplexity-User",
      "Bingbot",
    ]);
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
    expect(SELLER_GUIDES).toHaveLength(6);
    for (const guide of SELLER_GUIDES) {
      expect(urls).toContain(`https://highlanderrei.com${guide.path}`);
    }
    expect(urls).toContain("https://highlanderrei.com/sell/guides/how-to-sell-a-house-fast-in-arizona");
    expect(urls).toContain("https://highlanderrei.com/sell/guides/cash-offer-vs-listing-with-agent-arizona");
    expect(urls).toContain("https://highlanderrei.com/sell/guides/selling-rental-house-with-tenants-arizona");
    expect(urls).toContain("https://highlanderrei.com/sell/calculator");
    expect(urls).toContain("https://highlanderrei.com/es/oferta-en-efectivo");
    expect(urls).toContain("https://highlanderrei.com/es/calculadora-vender-casa");
    expect(urls).toContain("https://highlanderrei.com/es/guias");
    expect(urls).toContain("https://highlanderrei.com/sell/phoenix/foreclosure");
    expect(urls).toContain("https://highlanderrei.com/sell/peoria/inherited");
    expect(urls).toContain("https://highlanderrei.com/es/guias/linea-de-tiempo-ejecucion-hipotecaria-arizona");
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
      "queen-creek",
      "san-tan-valley",
      "maricopa",
      "casa-grande",
      "el-mirage",
      "tolleson",
      "maryvale",
      "west-phoenix",
    ]);
    expect(getLandingPage("surprise")?.faqs.length).toBeGreaterThan(2);
    expect(getLandingPage("south-phoenix")?.kind).toBe("city");
    expect(getLandingPage("queen-creek")?.kind).toBe("city");
    expect(getLandingPage("maryvale")?.faqs.length).toBeGreaterThan(2);
    expect(ALL_SITUATION_PAGES.map((page) => page.slug)).toEqual([
      "foreclosure",
      "inherited-property",
      "divorce",
      "behind-on-payments",
      "problem-tenants",
      "sell-as-is",
      "tired-landlord",
      "fire-water-damage",
      "code-violations",
      "relocation",
      "vacant-house",
      "tax-liens",
      "bankruptcy",
      "hoarder-house",
    ]);
    expect(getLandingPage("phoenix")?.faqs.length).toBeGreaterThan(2);
    expect(getLandingPage("foreclosure")?.kind).toBe("situation");
    expect(getLandingPage("bankruptcy")?.disclaimer?.en).toMatch(/not legal/i);
    for (const page of ALL_LANDING_PAGES) {
      expect(page.faqs.length).toBeGreaterThan(2);
      for (const slug of page.relatedSlugs) {
        expect(getLandingPage(slug), `${page.slug} related slug ${slug}`).toBeTruthy();
      }
    }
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
    expect(text).toContain("https://highlanderrei.com/sell/guides/how-to-sell-a-house-fast-in-arizona");
    expect(text).toContain("https://highlanderrei.com/sell/guides/cash-offer-vs-listing-with-agent-arizona");
    expect(text).toContain("https://highlanderrei.com/sell/guides/selling-rental-house-with-tenants-arizona");
    expect(text).toContain("Sell by City");
    expect(text).toContain("Sell by Situation");
    expect(text).toContain("https://highlanderrei.com/sell/surprise");
    expect(text).toContain("https://highlanderrei.com/sell/queen-creek");
    expect(text).toContain("https://highlanderrei.com/sell/san-tan-valley");
    expect(text).toContain("https://highlanderrei.com/sell/maricopa");
    expect(text).toContain("https://highlanderrei.com/sell/casa-grande");
    expect(text).toContain("https://highlanderrei.com/sell/maryvale");
    expect(text).toContain("https://highlanderrei.com/sell/west-phoenix");
    expect(text).toContain("https://highlanderrei.com/sell/tired-landlord");
    expect(text).toContain("https://highlanderrei.com/sell/bankruptcy");
    expect(text).toContain("https://highlanderrei.com/sell/hoarder-house");
    expect(text).toContain("https://highlanderrei.com/sell/cash");
    expect(text).toContain("https://highlanderrei.com/how-it-works");
    expect(text).toContain("https://highlanderrei.com/es/vender-casa-rapido-arizona");
    expect(text).toContain("https://highlanderrei.com/sell/calculator");
    expect(text).toContain("https://highlanderrei.com/es/oferta-en-efectivo");
    expect(text).toContain("https://highlanderrei.com/es/calculadora-vender-casa");
    expect(text).toContain("https://highlanderrei.com/sell/phoenix/foreclosure");
    expect(text).toContain("https://highlanderrei.com/sell/gilbert/inherited");
    expect(text).toContain("https://highlanderrei.com/es/guias/como-vender-casa-rapido-como-esta-arizona");
    expect(text).toContain("Arizona only");
    expect(text).not.toContain("highlanderbuyshomes.com/get-my-cash-offer");
    expect(text).not.toMatch(/Dallas|Texas/);
  });

  it("keeps public seller cash-offer CTAs on highlanderrei.com", () => {
    const files = [
      path.resolve("lib/seo/site.ts"),
      path.resolve("lib/seo/attribution.ts"),
      path.resolve("public/llms.txt"),
      path.resolve("app/(public)/HomeView.tsx"),
      path.resolve("app/(public)/sell/cash/page.tsx"),
      path.resolve("app/(public)/sell/flex/page.tsx"),
      path.resolve("components/AddressOfferForm.tsx"),
    ];
    for (const file of files) {
      expect(readFileSync(file, "utf8")).not.toContain("highlanderbuyshomes.com/get-my-cash-offer");
    }
    expect(readFileSync(path.resolve("lib/seo/site.ts"), "utf8")).toContain('OFFER_PATH = "/sell/cash"');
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

  it("adds HowTo schema for the sell-fast guide and keeps tenant guidance informational", () => {
    const fast = SELLER_GUIDES.find((guide) => guide.slug === "how-to-sell-a-house-fast-in-arizona");
    const tenants = SELLER_GUIDES.find((guide) => guide.slug === "selling-rental-house-with-tenants-arizona");
    expect(fast?.howTo?.steps.length).toBeGreaterThan(3);
    const howTo = howToJsonLd({ ...fast!.howTo!, path: fast!.path });
    expect(howTo["@type"]).toBe("HowTo");
    expect(howTo.step).toHaveLength(fast!.howTo!.steps.length);
    expect(tenants?.disclaimer).toMatch(/Arizona Residential Landlord and Tenant Act/);
    expect(tenants?.disclaimer).toMatch(/not legal advice/i);
  });

  it("wires sticky mobile seller CTAs, next/image heroes, and cash-offer form anchors", () => {
    const layout = readFileSync(path.resolve("app/(public)/layout.tsx"), "utf8");
    const cta = readFileSync(path.resolve("components/seo/MobileSellerCta.tsx"), "utf8");
    const landing = readFileSync(path.resolve("components/seo/LandingView.tsx"), "utf8");
    const guide = readFileSync(path.resolve("components/seo/GuideView.tsx"), "utf8");
    const hero = readFileSync(path.resolve("components/seo/SellerHeroImage.tsx"), "utf8");
    const home = readFileSync(path.resolve("app/(public)/HomeView.tsx"), "utf8");
    expect(layout).toContain("MobileSellerCta");
    expect(cta).toContain("CONTACT.phoneHref");
    expect(readFileSync(path.resolve("lib/site/contact.ts"), "utf8")).toContain("tel:+14809192344");
    expect(cta).toContain("Get My Cash Offer");
    expect(cta).toContain("buildOfferUrl");
    expect(hero).toContain('from "next/image"');
    expect(hero).toContain("loading={preload ? undefined : \"lazy\"}");
    expect(landing).toContain("SellerHeroImage");
    expect(landing).toContain("CASH_OFFER_FORM_ID");
    expect(guide).toContain("/sell/cash");
    expect(guide).toContain("SellerLeadForm");
    expect(home).toContain("preload");
    expect(home).toContain('formId="cash-offer-form"');
    expect(isSellerPath("/sell/phoenix")).toBe(true);
    expect(isSellerPath("/sell/calculator")).toBe(true);
    expect(isSellerPath("/es/oferta-en-efectivo")).toBe(true);
    expect(isSellerPath("/buy")).toBe(false);
    expect(sellerSourceFromPath("/sell/foreclosure")).toEqual({ landing: "/sell/foreclosure", sourceSlug: "foreclosure" });
    expect(sellerSourceFromPath("/sell/calculator")).toEqual({ landing: "/sell/calculator", sourceSlug: "calculator" });
    expect(sellerSourceFromPath("/sell/phoenix/foreclosure")).toEqual({
      landing: "/sell/phoenix/foreclosure",
      sourceSlug: "phoenix-foreclosure",
    });
    expect(sellerSourceFromPath("/es/calculadora-vender-casa")).toEqual({
      landing: "/es/calculadora-vender-casa",
      sourceSlug: "es-calculadora-vender-casa",
    });
  });
});
