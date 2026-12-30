// Splits a signed offer packet back into one PDF per form, using the page layout saved when the packet was built.
import { PDFDocument } from "pdf-lib";
import { AAR_FORMS } from "./aar-forms";
import type { PacketPage } from "./offer-esign";

const clean = (s: string) => s.replace(/[^\w .,#&()-]+/g, "").replace(/\s+/g, " ").trim();

/** One file per form, in packet order: "Purchase Contract - 10317 W Andover Ave.pdf". Empty if the layout doesn't fit. */
export async function splitOfferPacket(pdf: Uint8Array | Buffer, layout: PacketPage[], address: string): Promise<{ filename: string; content: Buffer }[]> {
  const src = await PDFDocument.load(pdf);
  if (layout.length !== src.getPageCount()) return [];
  const groups: { form: PacketPage["form"]; pages: number[] }[] = [];
  layout.forEach((p, i) => {
    const last = groups[groups.length - 1];
    if (last && last.form === p.form) last.pages.push(i);
    else groups.push({ form: p.form, pages: [i] });
  });
  const out: { filename: string; content: Buffer }[] = [];
  for (const g of groups) {
    const doc = await PDFDocument.create();
    const pages = await doc.copyPages(src, g.pages);
    pages.forEach((p) => doc.addPage(p));
    out.push({ filename: `${clean(AAR_FORMS[g.form].name)} - ${clean(address) || "property"}.pdf`, content: Buffer.from(await doc.save()) });
  }
  return out;
}
