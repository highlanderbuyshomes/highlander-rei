import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApi } from "@/lib/session";
import { globalSearch } from "@/lib/hub/global-search";

/** The admin header's search box: people, texts and E-Sign documents matching ?q=. Admins only. */
export async function GET(req: NextRequest) {
  const me = await requireAdminApi();
  if (!me) return NextResponse.json({ error: "Sign in again." }, { status: 401 });
  const q = req.nextUrl.searchParams.get("q") ?? "";
  return NextResponse.json(await globalSearch(q), { headers: { "Cache-Control": "no-store" } });
}
