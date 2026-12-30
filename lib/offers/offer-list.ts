/**
 * Every offer Highlander has written, for E-Sign's Dashboard and Offer History: MLS offers to listing agents
 * (on-market) and offers sent straight to sellers (direct-to-seller). Listing agreements aren't offers.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { customObject, deriveStage, numericPrice, STAGE_LABELS, type PipelineStage } from "@/app/admin/(protected)/offers/pipeline";
import { loadListingWatch, type ListingWatch } from "./listing-store";
import { dealStatusOf, DEAL_LABELS, type DealStatus, type ListingStatus } from "./offer-status";
import { kindFor, loadFollowUps, nextStep, SEQUENCES, type FollowUpState, type SequenceKind } from "./followup";

export type OfferRow = {
  id: string;
  kind: SequenceKind;
  type: string;
  createdAt: Date;
  address: string;
  mlsNumber: string;
  status: string;
  stage: PipelineStage;
  stageLabel: string;
  /** Highlander's side: Offer made → Under contract → Deal assigned → Closed. */
  deal: DealStatus;
  dealLabel: string;
  /** What the MLS last said about the listing (on-market offers only). */
  listing: ListingWatch | null;
  listingStatus: ListingStatus;
  offerPrice: number;
  listPrice: number | null;
  /** Who the offer goes to: the listing agent (on-market) or the seller (direct-to-seller). */
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  buyer: string;
  emailedAt: string | null;
  signers: { name: string; signedAt: Date | null; token: string }[];
  followUp: FollowUpState | null;
  followUpNext: { label: string; dueAt: Date; index: number; total: number } | null;
};

export type OfferFilter = { q?: string; kind?: SequenceKind | ""; stage?: PipelineStage | ""; take?: number };

const str = (v: unknown) => (typeof v === "string" ? v : "");

export async function loadOfferRows(filter: OfferFilter = {}): Promise<OfferRow[]> {
  const q = filter.q?.trim();
  const where: Prisma.AgreementWhereInput = {
    type: filter.kind === "on_market" ? "mls_offer" : filter.kind === "direct_to_seller" ? { notIn: ["mls_offer", "listing"] } : { not: "listing" },
    ...(q ? { OR: [{ address: { contains: q, mode: "insensitive" } }, { sellers: { contains: q, mode: "insensitive" } }, { agentName: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const [agreements, followUps, watch] = await Promise.all([
    prisma.agreement.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: filter.take ?? 500,
      include: { signers: { orderBy: { order: "asc" }, include: { contact: { select: { phone: true } } } } },
    }),
    loadFollowUps(),
    loadListingWatch(),
  ]);

  const rows = agreements.map((a): OfferRow => {
    const cf = customObject(a.customFields);
    const mls = customObject((cf.mlsOffer ?? null) as Prisma.JsonValue);
    const packet = customObject((cf.offerPacket ?? null) as Prisma.JsonValue);
    const kind = kindFor(a.type);
    const stage = deriveStage(a.status, a.closingDate, cf, a.signers.some((s) => !!s.signedAt));
    const first = a.signers[0];
    const state = followUps[a.id] ?? null;
    const next = state ? nextStep(state) : null;
    const deal = dealStatusOf(cf.dealStatus, stage);
    const listing = kind === "on_market" ? watch[a.id] ?? null : null;
    return {
      id: a.id,
      kind,
      type: a.type,
      createdAt: a.createdAt,
      address: a.address,
      mlsNumber: str(mls.mlsNumber),
      status: a.status,
      stage,
      stageLabel: STAGE_LABELS[stage],
      deal,
      dealLabel: DEAL_LABELS[deal],
      listing,
      listingStatus: listing?.status ?? "unknown",
      offerPrice: numericPrice(a.offerPrice),
      listPrice: numericPrice(a.listPrice) || listing?.listPrice || null,
      contactName: kind === "on_market" ? str(mls.listAgent) || a.agentName || "" : a.sellers || first?.name || "",
      contactEmail: kind === "on_market" ? str(mls.listAgentEmail) || a.agentEmail || "" : first?.email || a.signerEmail || "",
      contactPhone: kind === "on_market" ? str(mls.listAgentPhone) || a.agentPhone || "" : first?.contact?.phone || "",
      buyer: a.companyBuyer || "",
      emailedAt: str(packet.emailedAt) || null,
      signers: a.signers.map((s) => ({ name: s.name, signedAt: s.signedAt, token: s.token })),
      followUp: state,
      followUpNext: next ? { label: next.step.subject, dueAt: next.dueAt, index: next.index, total: next.total } : null,
    };
  });
  return filter.stage ? rows.filter((r) => r.stage === filter.stage) : rows;
}

export const sequenceLabel = (kind: SequenceKind) => SEQUENCES[kind].label;
