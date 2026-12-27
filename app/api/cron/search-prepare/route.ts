import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { DEAL_SEARCH_TAG } from "@/lib/search/cached-search";
import { refreshPrepared } from "@/lib/search/prepared";

// Rebuilds Deal Search's prepared views (lib/search/prepared.ts). Called after each MLS sync by
// .github/workflows/reso-sync.yml, and by hand from the "Deal Search prepared views" workflow.
export const maxDuration = 300;
export const dynamic = "force-dynamic";

function authorized(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const got = req.headers.get("authorization") ?? "";
  if (!secret) return false;
  const want = Buffer.from(`Bearer ${secret}`);
  const have = Buffer.from(got);
  return want.length === have.length && timingSafeEqual(want, have);
}

async function handle(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const started = Date.now();
  const report = await refreshPrepared();
  // Cached searches rebuild from the fresh views on their next view.
  revalidateTag(DEAL_SEARCH_TAG, "max");
  const out = { ...report, totalMs: Date.now() - started };
  console.log("[search/prepare]", JSON.stringify(out));
  return NextResponse.json(out);
}

export const GET = handle;
export const POST = handle;
