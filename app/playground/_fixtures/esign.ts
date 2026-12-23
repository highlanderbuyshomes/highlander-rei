// E-Sign: agreements in every state, one full agreement for the detail screen, saved contacts and templates.
import { esignStatus, type ESignTab } from "@/lib/esign-status";
import type { DetailAgreement } from "@/app/admin/(protected)/agreements/[id]/AgreementDetailView";
import type { ESignRow } from "@/app/admin/(protected)/agreements/_ui/esign-list";
import type { ESignCounts } from "@/app/admin/(protected)/agreements/_ui/filters";
import type { TemplateInfo } from "@/app/admin/(protected)/agreements/templates-body";
import { addressOf, people } from "./people";

const HOUR = 3600_000, DAY = 24 * HOUR;
const TYPES = ["cash_offer", "flex_equity", "listing", "aif_novation"];
const STATUSES = ["sent", "draft", "signed", "completed", "sent", "cancelled", "sent", "completed", "draft", "sent", "signed", "completed"];

export function agreements(now: number): ESignRow[] {
  return people("sellers", 12).map((p, i) => {
    const status = STATUSES[i];
    const created = new Date(now - (i * 2 + 1) * DAY - i * 3 * HOUR);
    const signedAll = status === "signed" || status === "completed";
    const buyer = { id: `sg-${i}-b`, name: "Highlander REI LLC", email: "offers@example.com" };
    const signers = [
      { id: `sg-${i}-s`, name: p.name, email: p.email },
      ...(i % 3 === 0 ? [{ id: `sg-${i}-s2`, name: `${p.name.split(" ")[0] === "Maria" ? "Jose" : "Chris"} ${p.name.split(" ")[1]}`, email: `co.${p.email}` }] : []),
      buyer,
    ].map((s, j) => ({
      ...s,
      emailedAt: status === "draft" ? null : new Date(created.getTime() + HOUR),
      signedAt: signedAll || (status === "sent" && j === 0 && i % 2 === 0) ? new Date(created.getTime() + (j + 2) * HOUR) : null,
    }));
    return {
      id: `agr-${i + 1}`,
      type: TYPES[i % TYPES.length],
      address: addressOf(p),
      sellers: signers.filter((s) => s !== signers[signers.length - 1]).map((s) => s.name).join(" & "),
      status,
      createdAt: created,
      pdfUrl: status === "draft" ? null : "#",
      completedPdfUrl: status === "completed" ? "#" : null,
      signers,
    };
  });
}

export function esignCounts(rows: ESignRow[]): ESignCounts {
  const c: ESignCounts = { waiting: 0, signed: 0, cancelled: 0, all: rows.length };
  for (const r of rows) c[esignStatus(r)]++;
  return c;
}

export const byTab = (rows: ESignRow[], tab: ESignTab) => (tab === "all" ? rows : rows.filter((r) => esignStatus(r) === tab));

export function agreementDetail(now: number): DetailAgreement {
  const [p] = people("sellers", 1);
  const created = new Date(now - 2 * DAY);
  return {
    id: "agr-1",
    type: "cash_offer",
    status: "sent",
    address: addressOf(p),
    sellers: p.name,
    createdAt: created,
    pdfUrl: "#",
    completedPdfUrl: null,
    signerName: p.name,
    signerToken: "playground-token",
    signedAt: null,
    agreementDate: created.toISOString().slice(0, 10),
    companyBuyer: "Highlander REI LLC and/or assigns",
    seller1Name: p.name,
    seller2Name: null,
    offerPrice: "$268,000",
    earnestMoney: "$2,500",
    cashAtClosing: "$265,500",
    inspectionPeriod: "10 days",
    titleOffice: "Fidelity Title, Scottsdale",
    daysToClosing: "21",
    closingDate: new Date(now + 21 * DAY).toISOString().slice(0, 10),
    listPrice: null,
    brokerComp: null,
    listingStart: null,
    listingEnd: null,
    agentName: null,
    agentEmail: null,
    agentPhone: null,
    agentLicense: null,
    brokerageName: null,
    agencyRelationship: null,
    notes: "Seller keeps the fridge. Tenant out by closing.",
    signers: [
      { id: "sg-1", name: p.name, email: p.email, order: 0, contactId: "c-1", emailedAt: new Date(created.getTime() + HOUR), signedAt: new Date(created.getTime() + 5 * HOUR), token: "t1" },
      { id: "sg-2", name: "Highlander REI LLC", email: "offers@example.com", order: 1, contactId: null, emailedAt: null, signedAt: null, token: "t2" },
    ],
  };
}

export function signerContacts() {
  return people("sellers", 6).map((p, i) => ({ id: `c-${i + 1}`, name: p.name, email: p.email, phone: p.phone, company: p.company }));
}

export function templateInfo(now: number): Record<string, TemplateInfo | undefined> {
  return {
    cash_offer: { pdfUrl: "#", description: "Standard AZ cash purchase agreement", updatedAt: new Date(now - 12 * DAY), _count: { fields: 18 } },
    flex_equity: { pdfUrl: "#", description: null, updatedAt: new Date(now - 40 * DAY), _count: { fields: 9 } },
    listing: { pdfUrl: null, description: null, updatedAt: new Date(now - 60 * DAY), _count: { fields: 0 } },
    aif_novation: undefined,
  };
}
