import type { Metadata } from "next";
import OfferWriter, { type OfferWriterParams } from "../../offers/new/OfferWriter";
import { ESignHeader } from "../_ui/esign-header";

export const metadata: Metadata = { title: "Generate Offer | E-Sign | Highlander REI" };

export default async function GenerateOfferPage({ searchParams }: { searchParams: Promise<OfferWriterParams> }) {
  return (
    <div className="flex min-h-[calc(100vh-56px)] flex-col bg-canvas">
      <ESignHeader title="Generate Offer" subtitle="Arizona REALTORS® forms, filled by Highlander" />
      <OfferWriter params={await searchParams} />
    </div>
  );
}
