/**
 * E-Sign for a saved offer: where each person signs and initials the filled Arizona REALTORS® packet.
 *
 * Highlander's own signature is typed onto the packet when it is built, so on a Highlander offer the people
 * signing through E-Sign are the sellers (signer 1 = Seller 1, signer 2 = Seller 2). When an outside buyer
 * makes the offer, they sign first (signer 1 = Buyer) and the sellers follow.
 */
import type { AgreementField } from "@/lib/agreement-fields";
import { AAR_FORMS, type AarField, type AarFormKey } from "./aar-forms";

/** One page of a built packet: which form it is, and that form's page number. */
export type PacketPage = { form: AarFormKey; page: number };

type Mark = { page: number; x: number; y: number; w: number; kind: "sign" | "initials" | "date"; wholesale?: boolean };

/** Where Seller 1 and Seller 2 sign and initial, as PDF points from the top-left (y is the writing line). */
const SELLER_MARKS: Partial<Record<AarFormKey, [Mark[], Mark[]]>> = {
  purchase_contract: [
    [
      ...[2, 3, 4, 5, 6, 7, 8, 9, 10].map((page): Mark => ({ page, x: 48, y: 762, w: 40, kind: "initials" })),
      { page: 10, x: 212, y: 245, w: 30, kind: "initials" },
      { page: 10, x: 212, y: 618, w: 30, kind: "initials" },
      { page: 11, x: 72, y: 601, w: 190, kind: "sign" },
      { page: 11, x: 268, y: 601, w: 52, kind: "date" },
    ],
    [
      ...[2, 3, 4, 5, 6, 7, 8, 9, 10].map((page): Mark => ({ page, x: 95, y: 762, w: 40, kind: "initials" })),
      { page: 10, x: 271, y: 245, w: 30, kind: "initials" },
      { page: 10, x: 271, y: 618, w: 30, kind: "initials" },
      { page: 11, x: 333, y: 601, w: 190, kind: "sign" },
      { page: 11, x: 529, y: 601, w: 50, kind: "date" },
    ],
  ],
  seller_comp: [
    [{ page: 1, x: 44, y: 617, w: 206, kind: "sign" }, { page: 1, x: 256, y: 617, w: 48, kind: "date" }],
    [{ page: 1, x: 332, y: 617, w: 206, kind: "sign" }, { page: 1, x: 544, y: 617, w: 44, kind: "date" }],
  ],
  additional_clause: [
    [
      { page: 2, x: 430, y: 539, w: 44, kind: "initials", wholesale: true },
      { page: 4, x: 72, y: 287, w: 184, kind: "sign" },
      { page: 4, x: 262, y: 287, w: 50, kind: "date" },
    ],
    [
      { page: 2, x: 488, y: 539, w: 44, kind: "initials", wholesale: true },
      { page: 4, x: 333, y: 287, w: 184, kind: "sign" },
      { page: 4, x: 523, y: 287, w: 50, kind: "date" },
    ],
  ],
};

/** A buyer's own marks: the forms map's signatures, initials and signature dates for buyer 1 (and client) or buyer 2. */
function buyerMarks(form: AarFormKey, wholesale: boolean, second = false): Mark[] {
  return AAR_FORMS[form].fields.flatMap((f: AarField): Mark[] => {
    if (second ? !f.key.startsWith("buyer2") : !/^(buyer|client)/.test(f.key) || f.key.startsWith("buyer2")) return [];
    if (form === "additional_clause" && /^buyer2?Initials$/.test(f.key) && !wholesale) return [];
    if (f.kind === "sign" || f.kind === "initials") return [{ page: f.page, x: f.x, y: f.y, w: f.w, kind: f.kind }];
    if (f.key.endsWith("SignDate")) return [{ page: f.page, x: f.x, y: f.y, w: f.w, kind: "date" }];
    return [];
  });
}

const PAGE_W = 612;
const PAGE_H = 792;
const BOX = { sign: { up: 15, h: 19 }, initials: { up: 12, h: 15 }, date: { up: 10, h: 13 } } as const;
const LABEL = { sign: "Signature", initials: "Initials", date: "Date" } as const;

/**
 * Signature, initials and date boxes for E-Sign, in the 0–1 page coordinates the signing page uses.
 * `outsideBuyer`: the buyer signs through E-Sign too (they aren't typed onto the packet).
 */
export function offerSigningFields(
  layout: PacketPage[],
  opts: { signerCount: number; outsideBuyer: boolean; wholesale: boolean; buyer2?: boolean },
): AgreementField[] {
  const roles: { label: string; marks: (form: AarFormKey) => Mark[] }[] = [];
  if (opts.outsideBuyer) roles.push({ label: opts.buyer2 ? "Buyer 1" : "Buyer", marks: (form) => buyerMarks(form, opts.wholesale) });
  if (opts.buyer2) roles.push({ label: "Buyer 2", marks: (form) => buyerMarks(form, opts.wholesale, true) });
  roles.push({ label: "Seller 1", marks: (form) => SELLER_MARKS[form]?.[0] ?? [] });
  roles.push({ label: "Seller 2", marks: (form) => SELLER_MARKS[form]?.[1] ?? [] });

  const fields: AgreementField[] = [];
  roles.slice(0, Math.max(0, opts.signerCount)).forEach((role, signerIndex) => {
    layout.forEach(({ form, page }, i) => {
      for (const m of role.marks(form)) {
        if (m.page !== page) continue;
        if (m.wholesale && !opts.wholesale) continue;
        const box = BOX[m.kind];
        fields.push({
          id: `offer-${signerIndex}-${form}-${page}-${m.kind}-${m.x}-${m.y}`,
          type: m.kind === "sign" ? "signature" : m.kind,
          label: `${role.label} ${LABEL[m.kind]} · ${AAR_FORMS[form].name}`,
          page: i + 1,
          x: (m.x - 2) / PAGE_W,
          y: (m.y - box.up) / PAGE_H,
          width: (m.w + 4) / PAGE_W,
          height: box.h / PAGE_H,
          signerIndex,
        });
      }
    });
  });
  return fields;
}

/** Who each E-Sign signer is on an offer, in signing order. */
export const offerSignerLabels = (outsideBuyer: boolean, signerCount: number, buyer2 = false) =>
  [...(outsideBuyer ? [buyer2 ? "Buyer 1" : "Buyer"] : []), ...(buyer2 ? ["Buyer 2"] : []), "Seller 1", "Seller 2"].slice(0, signerCount);
