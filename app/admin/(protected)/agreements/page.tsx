import { redirect } from "next/navigation";

type Params = { tab?: string; type?: string };

// E-Sign has no Documents page: offers live in Offer History, and documents with mappings live in Settings → Templates.
export default async function AgreementsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  if (params.tab === "templates") redirect(`/admin/settings?tab=templates${params.type ? `&type=${encodeURIComponent(params.type)}` : ""}`);
  redirect("/admin/agreements/dashboard");
}
