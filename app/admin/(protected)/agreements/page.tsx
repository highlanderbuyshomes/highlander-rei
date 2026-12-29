import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AgreementsView from "./AgreementsView";
import { ESignHeader } from "./_ui/esign-header";
import { pageWide } from "../_ui/look";

export const metadata: Metadata = { title: "Documents | E-Sign | Highlander REI" };

type Params = { tab?: string; folder?: string; q?: string; type?: string; page?: string; status?: string; sent?: string };

export default async function AgreementsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  // Templates moved to Settings → Templates; old links still land there.
  if (params.tab === "templates") redirect(`/admin/settings?tab=templates${params.type ? `&type=${encodeURIComponent(params.type)}` : ""}`);

  return (
    <div className="flex min-h-[calc(100vh-56px)] flex-col bg-canvas">
      <ESignHeader activeTab="documents" />
      <main className={`${pageWide} min-w-0`}>
        <AgreementsView searchParams={params} />
      </main>
    </div>
  );
}
