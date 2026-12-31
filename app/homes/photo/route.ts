import { NextRequest, NextResponse } from "next/server";
import { PHOTO_WIDTHS, photoHostOk, type PhotoWidth } from "@/lib/homes/photo";

// One MLS photo, shrunk to a phone-friendly WebP. The CDN keeps each copy for a month, so a photo is
// fetched and resized once, not on every visit. Anything that goes wrong sends the browser to the original.

export const maxDuration = 30;

export async function GET(req: NextRequest) {
  const u = req.nextUrl.searchParams.get("u") ?? "";
  const w = Number(req.nextUrl.searchParams.get("w")) as PhotoWidth;
  if (!photoHostOk(u) || !PHOTO_WIDTHS.includes(w)) return new NextResponse("Not found", { status: 404 });
  try {
    const res = await fetch(u, { signal: AbortSignal.timeout(20_000), cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    // Loaded here so a missing native build falls back to the original photo instead of breaking the route.
    const sharp = (await import("sharp")).default;
    const out = await sharp(Buffer.from(await res.arrayBuffer()))
      .rotate()
      .resize({ width: w, withoutEnlargement: true })
      .webp({ quality: 72 })
      .toBuffer();
    return new NextResponse(new Uint8Array(out), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=604800, immutable",
        "CDN-Cache-Control": "public, max-age=2592000, immutable",
      },
    });
  } catch {
    return NextResponse.redirect(u, { status: 302, headers: { "Cache-Control": "no-store" } });
  }
}
