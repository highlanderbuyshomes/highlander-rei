import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/session";
import { loadListingExtras } from "@/lib/search/listing-extras";

/** Listing agents (live from the MLS) and the mortgage estimate for one Deal Search listing. */
export async function GET(req: NextRequest) {
  if (!(await requireAdminApi())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id query parameter is required" }, { status: 400 });
  try {
    const extras = await loadListingExtras(id);
    if (!extras) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(extras);
  } catch (err) {
    console.error("[admin/search/listing-extras] failed:", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
