import { requireAdmin } from "@/lib/session";
import type { Metadata } from "next";
import { cachedRunSearch, DEFAULT_SEARCH } from "@/lib/search/cached-search";
import MlsSearchWorkspace from "./MlsSearchWorkspace";

export const metadata: Metadata = { title: "Deal Search | Highlander REI" };

export default async function SearchPage() {
  await requireAdmin();

  // Mirrors the workspace's initial state: the "Status" criterion active with
  // Active + Coming Soon selected, nothing else applied, 70% ARV threshold.
  // Every later change re-queries through POST /api/admin/search.
  const initial = await cachedRunSearch(DEFAULT_SEARCH);

  return <MlsSearchWorkspace initial={initial} />;
}
