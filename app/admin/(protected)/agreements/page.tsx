import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AgreementsView from "./AgreementsView";
import { ESignHeader } from "./_ui/esign-header";
import Link from "next/link";
import { Plus } from "lucide-react";
import { btnPrimary, pageWide } from "../_ui/look";

export const metadata: Metadata = { title: "Documents | E-Sign | Highlander REI" };

type Params = { tab?: string; folder?: string; q?: string; type?: string; page?: string; status?: string; sent?: string };

export default async function AgreementsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  // Templates moved to Settings → Templates; old links still land there.
  if (params.tab === "templates") redirect(`/admin/settings?tab=templates${params.type ? `&type=${encodeURIComponent(params.type)}` : ""}`);

  return (
    <div className="flex min-h-[calc(100vh-56px)] flex-col bg-canvas">
      <ESignHeader
        title="Documents"
        subtitle="Agreements sent for signature"
        actions={
          <Link href="/admin/agreements/new" className={`${btnPrimary} h-9 px-3`}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            New agreement
          </Link>
        }
      />
      <main className={`${pageWide} min-w-0`}>
        <AgreementsView searchParams={params} />
      </main>
    </div>
  );
}
