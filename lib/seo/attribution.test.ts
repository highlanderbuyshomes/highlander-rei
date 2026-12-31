import { describe, expect, it } from "vitest";
import { attributionLines, buildOfferUrl, readUtmParams, sanitizeLandingPath, sanitizeSlug, seoLeadSource } from "./attribution";

describe("SEO lead attribution", () => {
  it("builds an on-site offer URL with landing, source, and preserved UTMs", () => {
    const href = buildOfferUrl({
      address: "123 Main St, Phoenix, AZ",
      landing: "/sell/phoenix",
      sourceSlug: "phoenix",
      utm: { utm_source: "google", utm_medium: "cpc", utm_campaign: "brand" },
    });
    const url = new URL(href, "https://highlanderrei.com");
    expect(url.origin).toBe("https://highlanderrei.com");
    expect(url.pathname).toBe("/sell/cash");
    expect(url.hash).toBe("#cash-offer-form");
    expect(url.searchParams.get("address")).toBe("123 Main St, Phoenix, AZ");
    expect(url.searchParams.get("landing")).toBe("/sell/phoenix");
    expect(url.searchParams.get("source")).toBe("seo-phoenix");
    expect(url.searchParams.get("utm_source")).toBe("google");
    expect(url.searchParams.get("utm_medium")).toBe("cpc");
    expect(url.searchParams.get("utm_campaign")).toBe("brand");
    expect(url.searchParams.get("utm_content")).toBe("/sell/phoenix");
    expect(href).not.toContain("highlanderbuyshomes.com");
  });

  it("sends Spanish landings to the Spanish cash-offer page", () => {
    const url = new URL(
      buildOfferUrl({ landing: "/es/calculadora-vender-casa", sourceSlug: "es-calculadora-vender-casa" }),
      "https://highlanderrei.com",
    );
    expect(url.pathname).toBe("/es/oferta-en-efectivo");
    expect(url.searchParams.get("source")).toBe("seo-es-calculadora-vender-casa");
  });

  it("defaults SEO UTMs when the visitor did not arrive with campaign tags", () => {
    const url = new URL(buildOfferUrl({ landing: "/sell/foreclosure", sourceSlug: "foreclosure" }), "https://highlanderrei.com");
    expect(url.pathname).toBe("/sell/cash");
    expect(url.searchParams.get("utm_source")).toBe("highlanderrei");
    expect(url.searchParams.get("utm_medium")).toBe("seo");
    expect(url.searchParams.get("utm_campaign")).toBe("arizona-seo");
  });

  it("sanitizes source slugs and landing paths", () => {
    expect(sanitizeSlug("Phoenix")).toBe("phoenix");
    expect(sanitizeSlug("../admin")).toBeNull();
    expect(sanitizeLandingPath("/sell/phoenix")).toBe("/sell/phoenix");
    expect(sanitizeLandingPath("https://evil.example")).toBeNull();
    expect(seoLeadSource("mesa")).toBe("highlander-rei/seo/mesa");
    expect(seoLeadSource(null)).toBe("highlander-rei/contact");
  });

  it("reads UTM params and writes attribution lines", () => {
    expect(readUtmParams("?utm_source=bing&utm_campaign=az")).toEqual({ utm_source: "bing", utm_campaign: "az" });
    expect(attributionLines({ landing: "/sell/mesa", sourceSlug: "mesa", utm: { utm_source: "bing" } })).toEqual([
      "Landing: /sell/mesa",
      "SEO source: mesa",
      "utm_source: bing",
    ]);
  });
});
