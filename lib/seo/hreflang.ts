export type HreflangPair = {
  en: string;
  es: string;
};

export const HREFLANG_PAIRS: HreflangPair[] = [
  { en: "/sell", es: "/es/vender-casa-rapido-arizona" },
  { en: "/sell/cash", es: "/es/oferta-en-efectivo" },
  { en: "/sell/calculator", es: "/es/calculadora-vender-casa" },
  { en: "/sell/guides/arizona-foreclosure-timeline", es: "/es/guias/linea-de-tiempo-ejecucion-hipotecaria-arizona" },
  { en: "/sell/guides/maricopa-county-probate-home-sale", es: "/es/guias/venta-casa-sucesion-probate-condado-maricopa" },
  { en: "/sell/guides/selling-house-as-is-liens-repairs-arizona", es: "/es/guias/como-vender-casa-rapido-como-esta-arizona" },
];

export function hreflangFor(path: string): Record<string, string> | undefined {
  const pair = HREFLANG_PAIRS.find((item) => item.en === path || item.es === path);
  if (!pair) return undefined;
  return {
    "en-US": pair.en,
    "es-US": pair.es,
    "x-default": pair.en,
  };
}

export function counterpartPath(path: string): string | undefined {
  const pair = HREFLANG_PAIRS.find((item) => item.en === path || item.es === path);
  if (!pair) return undefined;
  return pair.en === path ? pair.es : pair.en;
}
