import type { FaqItem } from "./jsonld";

export type CalculatorLang = "en" | "es";

export type CalculatorInputs = {
  homeValue: number;
  repairs: number;
  commissionPct: number;
  listingClosingPct: number;
  listingClosingFixed: number;
  buyerConcessionsPct: number;
  monthlyHolding: number;
  monthsOnMarket: number;
  cashOffer: number;
  cashSellerClosing: number;
  cashDays: number;
};

export const DEFAULT_CALCULATOR_INPUTS: CalculatorInputs = {
  homeValue: 425000,
  repairs: 18000,
  commissionPct: 5.5,
  listingClosingPct: 1.2,
  listingClosingFixed: 1850,
  buyerConcessionsPct: 2,
  monthlyHolding: 2350,
  monthsOnMarket: 3,
  cashOffer: 332000,
  cashSellerClosing: 0,
  cashDays: 14,
};

export type CalculatorResult = {
  listingSalePrice: number;
  listingCommission: number;
  listingClosing: number;
  listingConcessions: number;
  listingHolding: number;
  listingRepairs: number;
  listingNet: number;
  listingDays: number;
  cashOffer: number;
  cashClosing: number;
  cashHolding: number;
  cashNet: number;
  cashDays: number;
  netDifference: number;
};

function money(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value);
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function sanitizeCalculatorInputs(input: Partial<CalculatorInputs>): CalculatorInputs {
  const defaults = DEFAULT_CALCULATOR_INPUTS;
  return {
    homeValue: clamp(input.homeValue ?? defaults.homeValue, 0, 20_000_000),
    repairs: clamp(input.repairs ?? defaults.repairs, 0, 5_000_000),
    commissionPct: clamp(input.commissionPct ?? defaults.commissionPct, 0, 10),
    listingClosingPct: clamp(input.listingClosingPct ?? defaults.listingClosingPct, 0, 8),
    listingClosingFixed: clamp(input.listingClosingFixed ?? defaults.listingClosingFixed, 0, 50_000),
    buyerConcessionsPct: clamp(input.buyerConcessionsPct ?? defaults.buyerConcessionsPct, 0, 10),
    monthlyHolding: clamp(input.monthlyHolding ?? defaults.monthlyHolding, 0, 50_000),
    monthsOnMarket: clamp(input.monthsOnMarket ?? defaults.monthsOnMarket, 0, 24),
    cashOffer: clamp(input.cashOffer ?? defaults.cashOffer, 0, 20_000_000),
    cashSellerClosing: clamp(input.cashSellerClosing ?? defaults.cashSellerClosing, 0, 50_000),
    cashDays: clamp(input.cashDays ?? defaults.cashDays, 1, 180),
  };
}

export function calculateNetProceeds(raw: Partial<CalculatorInputs> = {}): CalculatorResult {
  const input = sanitizeCalculatorInputs(raw);
  const listingSalePrice = input.homeValue;
  const listingCommission = listingSalePrice * (input.commissionPct / 100);
  const listingClosing = listingSalePrice * (input.listingClosingPct / 100) + input.listingClosingFixed;
  const listingConcessions = listingSalePrice * (input.buyerConcessionsPct / 100);
  const listingHolding = input.monthlyHolding * input.monthsOnMarket;
  const listingRepairs = input.repairs;
  const listingNet =
    listingSalePrice - listingRepairs - listingCommission - listingClosing - listingConcessions - listingHolding;
  const listingDays = Math.round(input.monthsOnMarket * 30 + 35);

  const cashHolding = input.monthlyHolding * (input.cashDays / 30);
  const cashNet = input.cashOffer - input.cashSellerClosing - cashHolding;

  return {
    listingSalePrice: money(listingSalePrice),
    listingCommission: money(listingCommission),
    listingClosing: money(listingClosing),
    listingConcessions: money(listingConcessions),
    listingHolding: money(listingHolding),
    listingRepairs: money(listingRepairs),
    listingNet: money(listingNet),
    listingDays,
    cashOffer: money(input.cashOffer),
    cashClosing: money(input.cashSellerClosing),
    cashHolding: money(cashHolding),
    cashNet: money(cashNet),
    cashDays: Math.round(input.cashDays),
    netDifference: money(cashNet - listingNet),
  };
}

export function formatUsd(value: number, lang: CalculatorLang): string {
  return new Intl.NumberFormat(lang === "es" ? "es-US" : "en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

export const CALCULATOR_FAQS: Record<CalculatorLang, FaqItem[]> = {
  en: [
    {
      q: "Is this calculator a cash offer?",
      a: "No. It is an illustrative comparison of a traditional Maricopa County listing versus a cash sale. A real Highlander offer depends on the address, condition, title, and local comps.",
    },
    {
      q: "Why are Maricopa County closing costs listed separately?",
      a: "Arizona sales usually close through a title company. Seller-side title, escrow, recording, and HOA transfer items vary by file. The defaults are typical illustrations, not a quote from a title company.",
    },
    {
      q: "Does a higher list price always mean more cash at closing?",
      a: "Not always. Commission, repairs, buyer concessions, extra months of mortgage, taxes, insurance, HOA dues, and utilities can shrink the listing net. Compare walk-away cash, not the headline price.",
    },
    {
      q: "Are these numbers financial or legal advice?",
      a: "No. The calculator is a planning tool with editable assumptions. Talk with a tax advisor, attorney, or title officer about your actual payoff, liens, and net.",
    },
  ],
  es: [
    {
      q: "¿Esta calculadora es una oferta en efectivo?",
      a: "No. Es una comparación ilustrativa entre un listado tradicional en el Condado de Maricopa y una venta en efectivo. Una oferta real de Highlander depende de la dirección, la condición, el título y los comparables locales.",
    },
    {
      q: "¿Por qué se separan los costos de cierre de Maricopa?",
      a: "En Arizona el cierre suele pasar por una compañía de título. Título, escrow, registro y transferencias de HOA cambian según el expediente. Los valores por defecto son ejemplos, no una cotización de título.",
    },
    {
      q: "¿Un precio de lista más alto siempre deja más efectivo?",
      a: "No siempre. La comisión, las reparaciones, las concesiones al comprador y los meses extra de hipoteca, impuestos, seguro, HOA y servicios pueden reducir el neto del listado. Compara el efectivo que te llevas, no el precio de anuncio.",
    },
    {
      q: "¿Estos números son consejo financiero o legal?",
      a: "No. La calculadora es una herramienta de planeación con supuestos editables. Habla con un asesor fiscal, un abogado o un oficial de título sobre tu pago pendiente, gravámenes y neto real.",
    },
  ],
};

export const CALCULATOR_DISCLAIMER = {
  en: "These figures are illustrative estimates for Arizona and Maricopa County planning only. They are not a cash offer, appraisal, loan quote, or financial, tax, or legal advice. Actual net proceeds depend on title, liens, HOA items, repairs, buyer negotiations, and the contract you sign.",
  es: "Estas cifras son estimados ilustrativos para planear en Arizona y el Condado de Maricopa. No son una oferta en efectivo, un avalúo, una cotización de préstamo ni consejo financiero, fiscal o legal. El neto real depende del título, gravámenes, HOA, reparaciones, negociación y el contrato que firmes.",
};
