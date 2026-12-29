// The filled Arizona REALTORS® offer packet for one saved offer, as a PDF download.
import { requireAdmin } from "@/lib/session";
import { buildOfferPdf } from "@/lib/offers/offer-packet";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  try {
    const built = await buildOfferPdf(id);
    if (!built) return new Response("Offer not found.", { status: 404 });
    return new Response(Buffer.from(built.pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${built.fileName.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    return new Response(e instanceof Error ? e.message : "Couldn't build the offer.", { status: 409 });
  }
}
