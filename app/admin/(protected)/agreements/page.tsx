import type { Metadata } from "next";
import AgreementsView from "./AgreementsView";
import TemplatesView from "./TemplatesView";
import { ESignHeader } from "./_ui/esign-header";
import { pageWide } from "../_ui/look";

export const metadata: Metadata = { title: "E-Sign | Highlander REI" };

type Params = { tab?: string; folder?: string; q?: string; type?: string; page?: string; status?: string; sent?: string };

export default async function AgreementsPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const params = await searchParams;
  const activeTab = params.tab === "templates" ? "templates" : "agreements";

  return (
    <div className="flex min-h-[calc(100vh-56px)] flex-col bg-canvas">
      <ESignHeader activeTab={activeTab} />

      {activeTab === "agreements" ? (
        <main className={`${pageWide} min-w-0`}>
          <AgreementsView searchParams={params} />
        </main>
      ) : (
        <TemplatesView searchParams={params} />
      )}
    </div>
  );
}
