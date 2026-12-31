export const CASH_OFFER_FORM_ID = "cash-offer-form";
export const CASH_OFFER_ADDRESS_ID = "cash-offer-address";

const SELLER_EXACT = new Set([
  "/",
  "/how-it-works",
  "/es/vender-casa-rapido-arizona",
  "/es/oferta-en-efectivo",
  "/es/calculadora-vender-casa",
  "/es/guias",
]);

export function isSellerPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  if (SELLER_EXACT.has(pathname)) return true;
  if (pathname.startsWith("/es/guias/")) return true;
  return pathname === "/sell" || pathname.startsWith("/sell/");
}

export function sellerSourceFromPath(pathname: string): { landing: string; sourceSlug: string } {
  if (pathname === "/") return { landing: "/", sourceSlug: "home" };
  if (pathname === "/how-it-works") return { landing: "/how-it-works", sourceSlug: "how-it-works" };
  if (pathname === "/es/vender-casa-rapido-arizona") {
    return { landing: pathname, sourceSlug: "es-vender-casa-rapido-arizona" };
  }
  if (pathname === "/es/oferta-en-efectivo") return { landing: pathname, sourceSlug: "es-oferta-en-efectivo" };
  if (pathname === "/es/calculadora-vender-casa") {
    return { landing: pathname, sourceSlug: "es-calculadora-vender-casa" };
  }
  if (pathname === "/es/guias") return { landing: pathname, sourceSlug: "es-guias" };
  const spanishGuide = pathname.match(/^\/es\/guias\/([a-z0-9-]+)$/);
  if (spanishGuide) return { landing: pathname, sourceSlug: `es-${spanishGuide[1]}`.slice(0, 80) };
  if (pathname === "/sell") return { landing: "/sell", sourceSlug: "sell" };
  if (pathname === "/sell/cash") return { landing: "/sell/cash", sourceSlug: "cash" };
  if (pathname === "/sell/flex") return { landing: "/sell/flex", sourceSlug: "flex" };
  if (pathname === "/sell/areas") return { landing: "/sell/areas", sourceSlug: "areas" };
  if (pathname === "/sell/situations") return { landing: "/sell/situations", sourceSlug: "situations" };
  if (pathname === "/sell/guides") return { landing: "/sell/guides", sourceSlug: "guides" };
  if (pathname === "/sell/calculator") return { landing: "/sell/calculator", sourceSlug: "calculator" };
  const citySituation = pathname.match(/^\/sell\/([a-z0-9-]+)\/(foreclosure|inherited)$/);
  if (citySituation) {
    return { landing: pathname, sourceSlug: `${citySituation[1]}-${citySituation[2]}` };
  }
  const guide = pathname.match(/^\/sell\/guides\/([a-z0-9-]+)$/);
  if (guide) return { landing: pathname, sourceSlug: guide[1] };
  const landing = pathname.match(/^\/sell\/([a-z0-9-]+)$/);
  if (landing) return { landing: pathname, sourceSlug: landing[1] };
  return { landing: pathname, sourceSlug: "sell" };
}
