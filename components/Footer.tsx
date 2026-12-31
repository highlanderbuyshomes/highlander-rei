"use client";
import { HubLogo } from "@/app/admin/(protected)/_ui/brand";
import Link from "next/link";
import { useLanguage } from "@/lib/LanguageContext";
import { CITY_SITUATION_PAGES } from "@/lib/seo/city-situations";
import { ALL_CITY_PAGES, ALL_SITUATION_PAGES } from "@/lib/seo/landings";
import { CONTACT } from "@/lib/site/contact";

const t = {
  en: {
    tagline: "Real estate solutions in Phoenix and across Arizona — whether you're selling, exploring options, or investing.",
    entity: "Highlander REI LLC",
    pathsLabel: "Paths",
    paths: [
      { href: "/sell", label: "Sell Your Home" },
      { href: "/sell/cash", label: "Cash Offer" },
      { href: "/sell/calculator", label: "Cash vs. Listing Calculator" },
      { href: "/sell/flex", label: "Flex Equity Program" },
      { href: "/sell/areas", label: "Sell by City" },
      { href: "/sell/situations", label: "Sell by Situation" },
      { href: "/sell/guides", label: "Arizona Seller Guides" },
      { href: "/how-it-works", label: "How It Works" },
      { href: "/es/vender-casa-rapido-arizona", label: "En Español" },
      { href: "/es/oferta-en-efectivo", label: "Oferta en efectivo" },
      { href: "/es/calculadora-vender-casa", label: "Calculadora en español" },
      { href: "/es/guias", label: "Guías en español" },
      { href: "/buy", label: "Buy" },
      { href: "/invest", label: "Invest With Us" },
    ],
    brandsLabel: "Brands",
    marketsLabel: "Sell by City",
    situationsLabel: "Sell by Situation",
    localLabel: "City and situation",
    contactLabel: "Contact",
    contactUs: "Contact Us",
    copyright: (year: number) => `© ${year} Highlander REI LLC. All rights reserved.`,
    markets: "Phoenix, AZ · Tucson · Arizona",
    privacy: "Privacy Policy",
    sms: "SMS Terms",
  },
  es: {
    tagline: "Soluciones inmobiliarias en Phoenix y en todo Arizona — ya sea que estés vendiendo, explorando opciones o invirtiendo.",
    entity: "Highlander REI LLC",
    pathsLabel: "Opciones",
    paths: [
      { href: "/sell", label: "Vender Tu Casa" },
      { href: "/es/oferta-en-efectivo", label: "Oferta en Efectivo" },
      { href: "/es/calculadora-vender-casa", label: "Calculadora de neto" },
      { href: "/sell/flex", label: "Programa Flex Equity" },
      { href: "/sell/areas", label: "Vender por ciudad" },
      { href: "/sell/situations", label: "Vender por situación" },
      { href: "/es/guias", label: "Guías en español" },
      { href: "/how-it-works", label: "Cómo funciona" },
      { href: "/es/vender-casa-rapido-arizona", label: "En Español" },
      { href: "/sell/calculator", label: "Calculadora en inglés" },
      { href: "/buy", label: "Comprar" },
      { href: "/invest", label: "Invertir Con Nosotros" },
    ],
    brandsLabel: "Marcas",
    marketsLabel: "Vender por ciudad",
    situationsLabel: "Vender por situación",
    localLabel: "Ciudad y situación",
    contactLabel: "Contacto",
    contactUs: "Contáctanos",
    copyright: (year: number) => `© ${year} Highlander REI LLC. Todos los derechos reservados.`,
    markets: "Phoenix, AZ · Tucson · Arizona",
    privacy: "Política de Privacidad",
    sms: "Términos de SMS",
  },
};

export default function Footer() {
  const { lang } = useLanguage();
  const c = t[lang];

  return (
    <footer className="site-footer">
      <div style={{ maxWidth: "1160px", margin: "0 auto", display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: "40px" }}>
        <div style={{ maxWidth: "260px" }}>
          <div style={{ display: "flex", alignItems: "center", marginBottom: "14px" }}>
            <HubLogo className="hl-wordmark" />
          </div>
          <p style={{ fontSize: "12.5px", lineHeight: 1.75 }}>{c.tagline}</p>
          <p style={{ fontSize: "11.5px", marginTop: "12px", color: "var(--mid)" }}>{c.entity}</p>
        </div>

        <div style={{ display: "flex", gap: "56px", flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: "10px", color: "var(--mid)", textTransform: "uppercase", letterSpacing: "1.2px", marginBottom: "14px" }}>{c.pathsLabel}</div>
            {c.paths.map((l) => (
              <div key={l.href} style={{ marginBottom: "10px" }}>
                <Link href={l.href} style={{ fontSize: "13px", color: "var(--mid)", textDecoration: "none" }}>{l.label}</Link>
              </div>
            ))}
          </div>

          <div>
            <div style={{ fontSize: "10px", color: "var(--mid)", textTransform: "uppercase", letterSpacing: "1.2px", marginBottom: "14px" }}>{c.brandsLabel}</div>
            <div style={{ marginBottom: "10px" }}>
              <a href="https://highlanderrei.com" style={{ fontSize: "13px", color: "var(--mid)", textDecoration: "none" }}>Highlander REI</a>
            </div>
            <div style={{ marginBottom: "10px" }}>
              <a href="https://highlanderbuyshomes.com" style={{ fontSize: "13px", color: "var(--mid)", textDecoration: "none" }}>Highlander Buys Homes</a>
            </div>
            <div style={{ marginBottom: "10px" }}>
              <a href="https://flipwithhighlander.com" style={{ fontSize: "13px", color: "var(--mid)", textDecoration: "none" }}>Flip With Highlander</a>
            </div>
          </div>

          <div>
            <div style={{ fontSize: "10px", color: "var(--mid)", textTransform: "uppercase", letterSpacing: "1.2px", marginBottom: "14px" }}>{c.marketsLabel}</div>
            <div style={{ marginBottom: "10px" }}>
              <Link href="/sell/areas" style={{ fontSize: "13px", color: "var(--mid)", textDecoration: "none", fontWeight: 600 }}>{lang === "es" ? "Vender por ciudad" : "Sell by City"}</Link>
            </div>
            {ALL_CITY_PAGES.map((city) => (
              <div key={city.slug} style={{ marginBottom: "10px" }}>
                <Link href={city.path} style={{ fontSize: "13px", color: "var(--mid)", textDecoration: "none" }}>{city.name[lang]}, AZ</Link>
              </div>
            ))}
          </div>

          <div>
            <div style={{ fontSize: "10px", color: "var(--mid)", textTransform: "uppercase", letterSpacing: "1.2px", marginBottom: "14px" }}>{c.situationsLabel}</div>
            <div style={{ marginBottom: "10px" }}>
              <Link href="/sell/situations" style={{ fontSize: "13px", color: "var(--mid)", textDecoration: "none", fontWeight: 600 }}>{lang === "es" ? "Vender por situación" : "Sell by Situation"}</Link>
            </div>
            {ALL_SITUATION_PAGES.map((item) => (
              <div key={item.slug} style={{ marginBottom: "10px" }}>
                <Link href={item.path} style={{ fontSize: "13px", color: "var(--mid)", textDecoration: "none" }}>{item.name[lang]}</Link>
              </div>
            ))}
          </div>

          <div>
            <div style={{ fontSize: "10px", color: "var(--mid)", textTransform: "uppercase", letterSpacing: "1.2px", marginBottom: "14px" }}>{c.localLabel}</div>
            {CITY_SITUATION_PAGES.map((item) => (
              <div key={item.slug} style={{ marginBottom: "10px" }}>
                <Link href={item.path} style={{ fontSize: "13px", color: "var(--mid)", textDecoration: "none" }}>
                  {item.cityName} {item.situationSlug === "foreclosure" ? (lang === "es" ? "ejecución" : "foreclosure") : lang === "es" ? "heredada" : "inherited"}
                </Link>
              </div>
            ))}
          </div>

          <div>
            <div style={{ fontSize: "10px", color: "var(--mid)", textTransform: "uppercase", letterSpacing: "1.2px", marginBottom: "14px" }}>{c.contactLabel}</div>
            <div style={{ marginBottom: "10px" }}>
              <a href={CONTACT.phoneHref} style={{ fontSize: "13px", color: "var(--mid)", textDecoration: "none" }}>{CONTACT.phone}</a>
            </div>
            <div style={{ marginBottom: "10px" }}>
              <a href={`mailto:${CONTACT.email}`} style={{ fontSize: "13px", color: "var(--mid)", textDecoration: "none" }}>{CONTACT.email}</a>
            </div>
            <div style={{ marginBottom: "10px" }}>
              <Link href="/contact" style={{ fontSize: "13px", color: "var(--black)", textDecoration: "none", fontWeight: 600 }}>{c.contactUs} →</Link>
            </div>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: "1160px", margin: "36px auto 0", paddingTop: "24px", borderTop: "1px solid var(--border-mid)", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "12px", fontSize: "11.5px", color: "var(--mid)" }}>
        <span>{c.copyright(new Date().getFullYear())}</span>
        <span style={{ display: "flex", gap: "18px", flexWrap: "wrap" }}>
          <Link href="/privacy" style={{ color: "inherit", textDecoration: "none" }}>{c.privacy}</Link>
          <Link href="/sms-terms" style={{ color: "inherit", textDecoration: "none" }}>{c.sms}</Link>
          <Link href="/es/vender-casa-rapido-arizona" style={{ color: "inherit", textDecoration: "none" }}>En Español</Link>
          <span>{c.markets}</span>
        </span>
      </div>
    </footer>
  );
}
