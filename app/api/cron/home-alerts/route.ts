import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { runHomeAlerts } from "@/lib/homes/send";

// Called by .github/workflows/home-alerts.yml. The repo is public: the response carries counts only.
export const maxDuration = 300;

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  return given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const result = await runHomeAlerts();
  return NextResponse.json(result, { status: result.failed && !result.emailed && !result.texted ? 502 : 200 });
}
