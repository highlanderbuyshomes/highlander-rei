/**
 * Where Highlander types each answer on the Arizona REALTORS® forms Steven downloads from his member forms
 * library. Only positions live here, never the forms themselves: the blank PDFs are uploaded once in
 * Settings → Offer forms and kept in Highlander's file storage.
 *
 * Coordinates are PDF points on a 612 × 792 letter page measured from the top-left corner; `y` is the text
 * baseline (just above the printed line). Pages are the uploaded file's own page numbers.
 */

export type AarFormKey = "agency_disclosure" | "buyer_broker" | "purchase_contract" | "seller_comp" | "additional_clause";

/**
 * text: typed answer · check: an X in a box · sign: script signature · initials: script initials ·
 * lines: a block typed one line per printed contract line (`lineHeight` apart, at most `maxLines`).
 */
export type AarFieldKind = "text" | "check" | "sign" | "initials" | "lines";

export type AarField = { key: string; page: number; x: number; y: number; w: number; kind?: AarFieldKind; size?: number; lineHeight?: number; maxLines?: number };

export type AarForm = {
  key: AarFormKey;
  name: string;
  /** The form revision these positions were measured on. */
  revision: string;
  pageCount: number;
  /** Pages copied into the offer, in order (e.g. the contract's Buyer Attachment page stays out). */
  pages: number[];
  /** When the form is ticked by default for a new offer. */
  hint: string;
  fields: AarField[];
};

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Buyer initials in the footer box of contract pages 2–10 (the contract's "Page 1 of 10" … "Page 9 of 10"). */
const contractFooterInitials: AarField[] = range(2, 10).flatMap((page): AarField[] => [
  { key: "buyerInitials", page, x: 470, y: 762, w: 46, kind: "initials" },
  // The footer box's second BUYER slot, for a second buyer.
  { key: "buyer2Initials", page, x: 525, y: 762, w: 44, kind: "initials" },
]);

export const AAR_FORMS: Record<AarFormKey, AarForm> = {
  agency_disclosure: {
    key: "agency_disclosure",
    name: "Real Estate Agency Disclosure and Election (Buyer)",
    revision: "11/2024",
    pageCount: 2,
    pages: [1, 2],
    hint: "For a buyer you represent who hasn't signed one yet.",
    fields: [
      { key: "firmName", page: 1, x: 156, y: 152, w: 418 },
      { key: "agentName", page: 1, x: 126, y: 171, w: 216 },
      { key: "clientInitials", page: 2, x: 440, y: 172, w: 52, kind: "initials" },
      { key: "repBuyer", page: 2, x: 57, y: 229, w: 8, kind: "check" },
      { key: "ackBuyer", page: 2, x: 116, y: 391, w: 8, kind: "check" },
      { key: "clientPrinted", page: 2, x: 60, y: 460, w: 240 },
      { key: "clientSign", page: 2, x: 60, y: 491, w: 190, kind: "sign" },
      { key: "clientSignDate", page: 2, x: 252, y: 491, w: 50 },
    ],
  },

  buyer_broker: {
    key: "buyer_broker",
    name: "Buyer-Broker Exclusive Employment Agreement",
    revision: "07/2026",
    pageCount: 3,
    pages: [1, 2, 3],
    hint: "For a new outside buyer you'll represent.",
    fields: [
      { key: "clientName", page: 1, x: 80, y: 160, w: 440 },
      { key: "firmName", page: 1, x: 84, y: 180, w: 436 },
      { key: "agentName", page: 1, x: 80, y: 200, w: 218 },
      { key: "termStart", page: 1, x: 227, y: 304, w: 134 },
      { key: "termEnd", page: 1, x: 64, y: 320, w: 118 },
      { key: "propResidential", page: 1, x: 63.5, y: 367, w: 8, kind: "check" },
      { key: "geoArea", page: 1, x: 210, y: 380, w: 368 },
      { key: "agencyAsSetForth", page: 1, x: 63.5, y: 454, w: 8, kind: "check" },
      { key: "clientInitials", page: 1, x: 154, y: 594, w: 126, kind: "initials" },
      { key: "compPctCheck", page: 1, x: 63.5, y: 715, w: 8, kind: "check" },
      { key: "compPct", page: 1, x: 74, y: 715, w: 54 },
      { key: "compAmtCheck", page: 1, x: 63.5, y: 727, w: 8, kind: "check" },
      { key: "compAmt", page: 1, x: 83, y: 727, w: 50 },
      { key: "clientInitials", page: 2, x: 154, y: 616, w: 126, kind: "initials" },
      { key: "clientInitials", page: 3, x: 154, y: 212, w: 126, kind: "initials" },
      { key: "clientSign", page: 3, x: 56, y: 449, w: 196, kind: "sign" },
      { key: "clientSignDate", page: 3, x: 254, y: 449, w: 50 },
      { key: "clientPrinted", page: 3, x: 56, y: 479, w: 250 },
      { key: "clientAddress", page: 3, x: 50, y: 509, w: 255 },
      { key: "clientCity", page: 3, x: 311, y: 509, w: 100 },
      { key: "clientState", page: 3, x: 416, y: 509, w: 100 },
      { key: "clientZip", page: 3, x: 528, y: 509, w: 50 },
      { key: "clientPhone", page: 3, x: 50, y: 539, w: 140 },
      { key: "clientEmail", page: 3, x: 200, y: 539, w: 378 },
      { key: "firmName", page: 3, x: 50, y: 569, w: 528 },
      { key: "firmStreet", page: 3, x: 50, y: 599, w: 255 },
      { key: "firmCity", page: 3, x: 311, y: 599, w: 100 },
      { key: "firmState", page: 3, x: 416, y: 599, w: 100 },
      { key: "firmZip", page: 3, x: 528, y: 599, w: 50 },
      { key: "agentSign", page: 3, x: 56, y: 629, w: 196, kind: "sign" },
      { key: "agentSignDate", page: 3, x: 254, y: 629, w: 50 },
    ],
  },

  purchase_contract: {
    key: "purchase_contract",
    name: "Residential Resale Real Estate Purchase Contract",
    revision: "02/2026",
    pageCount: 11,
    // Page 1 is the Buyer Attachment, which the form says is not part of the contract.
    pages: range(2, 11),
    hint: "Every offer.",
    fields: [
      // 1a–1b
      { key: "buyerName", page: 2, x: 106, y: 159, w: 470 },
      { key: "sellerNames", page: 2, x: 110, y: 184, w: 338 },
      { key: "sellerIn9c", page: 2, x: 467.5, y: 185, w: 8, kind: "check" },
      { key: "street", page: 2, x: 146, y: 235, w: 272 },
      { key: "apn", page: 2, x: 479, y: 235, w: 98 },
      { key: "city", page: 2, x: 89, y: 251, w: 198 },
      { key: "county", page: 2, x: 327, y: 251, w: 128 },
      { key: "zip", page: 2, x: 520, y: 251, w: 57 },
      { key: "legal", page: 2, x: 142, y: 267, w: 435, size: 8 },
      // 1c
      { key: "price", page: 2, x: 76, y: 316, w: 100 },
      { key: "earnest", page: 2, x: 76, y: 332, w: 100 },
      { key: "earnestNote", page: 2, x: 246, y: 332, w: 330 },
      { key: "balance", page: 2, x: 76, y: 348, w: 100 },
      { key: "balanceNote", page: 2, x: 250, y: 348, w: 326 },
      { key: "emWire", page: 2, x: 277.5, y: 429.5, w: 8, kind: "check" },
      { key: "emEscrow", page: 2, x: 382.5, y: 442.5, w: 8, kind: "check" },
      // 1d — COE date
      { key: "coeMonth", page: 2, x: 76, y: 517, w: 96 },
      { key: "coeDay", page: 2, x: 177, y: 517, w: 30 },
      { key: "coeYear", page: 2, x: 240, y: 517, w: 20 },
      // 1f — addenda
      { key: "addendaAdditionalClause", page: 2, x: 169, y: 699, w: 8, kind: "check" },
      { key: "addendaSellerComp", page: 2, x: 443, y: 712, w: 8, kind: "check" },
      { key: "addendaBuyerContingency", page: 2, x: 259, y: 699, w: 8, kind: "check" },
      { key: "addendaWaterWell", page: 2, x: 352, y: 699, w: 8, kind: "check" },
      { key: "addendaHoa", page: 2, x: 454, y: 699, w: 8, kind: "check" },
      { key: "addendaLeadPaint", page: 2, x: 67, y: 712, w: 8, kind: "check" },
      { key: "addendaLoanAssumption", page: 2, x: 195, y: 712, w: 8, kind: "check" },
      { key: "addendaWastewater", page: 2, x: 278, y: 712, w: 8, kind: "check" },
      { key: "addendaSellerFinancing", page: 2, x: 67, y: 724.5, w: 8, kind: "check" },
      { key: "addendaShortSale", page: 2, x: 145, y: 724.5, w: 8, kind: "check" },
      { key: "addendaSolar", page: 2, x: 202, y: 724.5, w: 8, kind: "check" },
      { key: "addendaOtherCheck", page: 2, x: 284, y: 724.5, w: 8, kind: "check" },
      { key: "addendaOther", page: 2, x: 324, y: 723, w: 254 },
      // 4d — lead-based paint: buyer initials the line that fits the year built
      { key: "leadInitialsPre1978", page: 5, x: 474, y: 670, w: 52, kind: "initials" },
      { key: "leadInitials1978", page: 5, x: 474, y: 695, w: 52, kind: "initials" },
      // 2h — type of financing: the blank after Seller Carryback
      { key: "financingOther", page: 4, x: 479, y: 154.5, w: 8, kind: "check" },
      { key: "financingOtherText", page: 4, x: 490, y: 152, w: 88 },
      // 3a — escrow/title company
      { key: "escrowCompany", page: 4, x: 68, y: 444, w: 508 },
      { key: "escrowStreet", page: 4, x: 68, y: 475, w: 248 },
      { key: "escrowCity", page: 4, x: 321, y: 475, w: 144 },
      { key: "escrowState", page: 4, x: 470, y: 475, w: 50 },
      { key: "escrowZip", page: 4, x: 526, y: 475, w: 50 },
      { key: "escrowEmail", page: 4, x: 68, y: 504, w: 248 },
      { key: "escrowPhone", page: 4, x: 320, y: 504, w: 140 },
      // 6f — sewer / septic
      { key: "sewer", page: 7, x: 68.5, y: 129.5, w: 8, kind: "check" },
      { key: "septic", page: 7, x: 140, y: 129.5, w: 8, kind: "check" },
      // 6k — Buyer declines a home warranty
      { key: "warrantyDeclined", page: 8, x: 68.5, y: 148.5, w: 8, kind: "check" },
      // 8a — additional terms, one per printed line 344–389
      { key: "additionalTerms", page: 9, x: 68, y: 89.5, w: 510, size: 9.5, kind: "lines", lineHeight: 14, maxLines: 46 },
      // 6a — inspection period (only when it isn't the printed ten days)
      { key: "inspectionDays", page: 6, x: 349, y: 464, w: 36 },
      // 8f / 8n buyer initials
      { key: "buyerInitials", page: 10, x: 474, y: 245, w: 30, kind: "initials" },
      { key: "buyerInitials", page: 10, x: 474, y: 618, w: 30, kind: "initials" },
      { key: "buyer2Initials", page: 10, x: 533, y: 245, w: 30, kind: "initials" },
      { key: "buyer2Initials", page: 10, x: 533, y: 618, w: 30, kind: "initials" },
      // 8o — terms of acceptance
      { key: "expiresMonthDay", page: 10, x: 82, y: 663, w: 190 },
      { key: "expiresYear", page: 10, x: 280, y: 663, w: 66 },
      { key: "expiresTime", page: 10, x: 360, y: 663, w: 60 },
      // 8q — buyer's broker
      { key: "agentName", page: 11, x: 68, y: 82, w: 224 },
      { key: "agentMls", page: 11, x: 298, y: 82, w: 142 },
      { key: "agentLicense", page: 11, x: 448, y: 82, w: 130 },
      { key: "firmName", page: 11, x: 68, y: 128, w: 372 },
      { key: "firmMls", page: 11, x: 448, y: 128, w: 130 },
      { key: "firmAddress", page: 11, x: 68, y: 152, w: 258 },
      { key: "firmState", page: 11, x: 332, y: 152, w: 40 },
      { key: "firmZip", page: 11, x: 378, y: 152, w: 62 },
      { key: "firmLicense", page: 11, x: 448, y: 152, w: 130 },
      { key: "agentPhone", page: 11, x: 68, y: 175, w: 124 },
      { key: "agentEmail", page: 11, x: 346, y: 175, w: 232 },
      // 8r — agency confirmation: Buyer
      { key: "agencyBuyer", page: 11, x: 68.5, y: 214.5, w: 8, kind: "check" },
      // 8s — buyer signs
      { key: "buyerSign", page: 11, x: 74, y: 258, w: 188, kind: "sign" },
      { key: "buyerSignDate", page: 11, x: 268, y: 258, w: 52 },
      { key: "buyerPrinted", page: 11, x: 68, y: 282, w: 252 },
      { key: "buyerAddress", page: 11, x: 68, y: 305, w: 252 },
      { key: "buyerCityStateZip", page: 11, x: 68, y: 328, w: 252 },
      { key: "buyer2Sign", page: 11, x: 335, y: 258, w: 188, kind: "sign" },
      { key: "buyer2SignDate", page: 11, x: 529, y: 258, w: 50 },
      { key: "buyer2Printed", page: 11, x: 327, y: 282, w: 252 },
      { key: "buyer2Address", page: 11, x: 327, y: 305, w: 252 },
      { key: "buyer2CityStateZip", page: 11, x: 327, y: 328, w: 252 },
      // 9a — seller's broker, from the MLS listing
      { key: "listAgentName", page: 11, x: 68, y: 393, w: 224 },
      { key: "listAgentMls", page: 11, x: 298, y: 393, w: 142 },
      { key: "listAgentLicense", page: 11, x: 448, y: 393, w: 130 },
      { key: "listFirmName", page: 11, x: 68, y: 440, w: 296 },
      { key: "listFirmMls", page: 11, x: 372, y: 440, w: 206 },
      { key: "listAgentPhone", page: 11, x: 68, y: 487, w: 124 },
      { key: "listAgentEmail", page: 11, x: 346, y: 487, w: 232 },
      // 9b — agency confirmation: Seller · 9c — seller's printed name
      { key: "listAgencySeller", page: 11, x: 68.5, y: 526, w: 8, kind: "check" },
      { key: "sellerPrinted", page: 11, x: 68, y: 624, w: 252 },
      ...contractFooterInitials,
    ],
  },

  seller_comp: {
    key: "seller_comp",
    name: "Seller Compensation Addendum",
    revision: "02/2025",
    pageCount: 1,
    pages: [1],
    hint: "When the seller pays your fee (Seller compensation is filled in).",
    fields: [
      { key: "originBuyer", page: 1, x: 265.5, y: 119, w: 8, kind: "check" },
      { key: "date", page: 1, x: 72, y: 135, w: 300 },
      { key: "buyerName", page: 1, x: 110, y: 151, w: 436 },
      { key: "sellerNames", page: 1, x: 116, y: 167, w: 430 },
      { key: "premises", page: 1, x: 92, y: 183, w: 496 },
      { key: "saleCheck", page: 1, x: 43.5, y: 279, w: 8, kind: "check" },
      { key: "salePct", page: 1, x: 82, y: 279, w: 37 },
      { key: "saleAmt", page: 1, x: 269, y: 279, w: 58 },
      { key: "buyerSign", page: 1, x: 44, y: 571, w: 206, kind: "sign" },
      { key: "buyerSignDate", page: 1, x: 256, y: 571, w: 48 },
      { key: "buyer2Sign", page: 1, x: 332, y: 571, w: 206, kind: "sign" },
      { key: "buyer2SignDate", page: 1, x: 544, y: 571, w: 44 },
      { key: "signerIsBuyer", page: 1, x: 151.5, y: 584, w: 8, kind: "check" },
    ],
  },

  additional_clause: {
    key: "additional_clause",
    name: "Additional Clause Addendum",
    revision: "11/2025",
    pageCount: 4,
    pages: [1, 2, 3, 4],
    hint: "Wholesale deals: discloses that Buyer is a wholesale buyer who may assign the contract.",
    fields: [
      { key: "buyerName", page: 1, x: 80, y: 151, w: 496 },
      { key: "sellerNames", page: 1, x: 78, y: 175, w: 498 },
      { key: "premises", page: 1, x: 130, y: 199, w: 446 },
      { key: "date", page: 1, x: 74, y: 223, w: 300 },
      { key: "wholesaler", page: 2, x: 48, y: 431.5, w: 8, kind: "check" },
      { key: "wholesaleBuyer", page: 2, x: 75.5, y: 480.5, w: 8, kind: "check" },
      { key: "buyerInitials", page: 2, x: 318, y: 539, w: 40, kind: "initials" },
      { key: "buyerSign", page: 4, x: 72, y: 253, w: 184, kind: "sign" },
      { key: "buyerSignDate", page: 4, x: 262, y: 253, w: 50 },
      { key: "buyerPrinted", page: 4, x: 70, y: 272, w: 250 },
      { key: "buyer2Initials", page: 2, x: 376, y: 539, w: 40, kind: "initials" },
      { key: "buyer2Sign", page: 4, x: 333, y: 253, w: 184, kind: "sign" },
      { key: "buyer2SignDate", page: 4, x: 523, y: 253, w: 50 },
      { key: "buyer2Printed", page: 4, x: 331, y: 272, w: 250 },
      { key: "sellerNames", page: 4, x: 70, y: 305, w: 250 },
    ],
  },
};

/** The order forms go into one offer PDF. */
export const AAR_FORM_ORDER: AarFormKey[] = ["agency_disclosure", "buyer_broker", "purchase_contract", "seller_comp", "additional_clause"];

export const isAarFormKey = (v: unknown): v is AarFormKey => typeof v === "string" && (AAR_FORM_ORDER as string[]).includes(v);
