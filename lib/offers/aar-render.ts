/**
 * Types the answers onto the uploaded Arizona REALTORS® forms and joins the chosen forms into one offer PDF.
 * The forms' own wording is never touched: answers go on top of the page, like typing on a printout.
 */
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, PDFDict, PDFName } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { AAR_FORMS, AAR_FORM_ORDER, type AarField, type AarFormKey } from "./aar-forms";
import { formValues, wrapLines, type PacketInput } from "./aar-values";

// Black, typed in a monospace face like the forms software fills them; signatures and initials in script.
const INK = rgb(0, 0, 0);

/** Largest size up to `max` at which `text` fits in `width`. */
function fit(font: PDFFont, text: string, width: number, max: number) {
  const w = font.widthOfTextAtSize(text, max);
  return w <= width ? max : Math.max(5, (max * width) / w);
}

type Fonts = { text: PDFFont; sans: PDFFont; bold: PDFFont; script: PDFFont };

function draw(page: PDFPage, f: AarField, value: string, fonts: Fonts) {
  const { height } = page.getSize();
  const y = height - f.y;
  if (f.kind === "check") {
    page.drawText("X", { x: f.x, y: y - 0.5, size: 9, font: fonts.bold, color: INK });
    return;
  }
  if (f.kind === "lines") {
    const size = f.size ?? 10;
    const width = Math.max(10, Math.floor(f.w / fonts.text.widthOfTextAtSize("M", size)));
    wrapLines(value, width).slice(0, f.maxLines ?? 1).forEach((line, i) => {
      if (line) page.drawText(line, { x: f.x, y: y - i * (f.lineHeight ?? 14), size, font: fonts.text, color: INK });
    });
    return;
  }
  const script = f.kind === "sign" || f.kind === "initials";
  // The date beside a signature is written like the signature service writes it.
  const font = script ? fonts.script : f.key.endsWith("SignDate") ? fonts.sans : fonts.text;
  const max = f.size ?? (f.kind === "sign" ? 15 : f.kind === "initials" ? 12 : 10);
  const size = fit(font, value, f.w, max);
  page.drawText(value, { x: f.x, y: y + 1, size, font, color: INK });
  // The script face is hairline-thin; a second pass a hair to the right gives it a pen's weight.
  if (script) page.drawText(value, { x: f.x + 0.35, y: y + 1.1, size, font, color: INK });
}

export type FormFile = { form: AarFormKey; bytes: Uint8Array | ArrayBuffer };

/**
 * One PDF with the chosen forms in packet order. `files` holds each form's uploaded blank; a form without
 * one is skipped and named in `missing`.
 */
export async function renderPacket(input: PacketInput, files: FormFile[]): Promise<{ pdf: Uint8Array; missing: AarFormKey[]; layout: { form: AarFormKey; page: number }[] }> {
  const out = await PDFDocument.create();
  out.registerFontkit(fontkit);
  const fonts = {
    text: await out.embedFont(StandardFonts.CourierBold),
    sans: await out.embedFont(StandardFonts.Helvetica),
    bold: await out.embedFont(StandardFonts.HelveticaBold),
    script: await out.embedFont(await readFile(path.join(process.cwd(), "public/fonts/Satisfy-Regular.ttf")), { subset: true }),
  };
  const byForm = new Map(files.map((f) => [f.form, f.bytes]));
  const missing: AarFormKey[] = [];
  const layout: { form: AarFormKey; page: number }[] = [];

  for (const key of AAR_FORM_ORDER) {
    if (!input.forms.includes(key)) continue;
    const bytes = byForm.get(key);
    if (!bytes) { missing.push(key); continue; }
    const form = AAR_FORMS[key];
    const src = await PDFDocument.load(bytes);
    const keep = form.pages.filter((p) => p <= src.getPageCount());
    const copied = await out.copyPages(src, keep.map((p) => p - 1));
    const values = formValues(key, input);
    copied.forEach((page, i) => {
      out.addPage(page);
      const pageNo = keep[i];
      layout.push({ form: key, page: pageNo });
      for (const f of form.fields) {
        if (f.page !== pageNo) continue;
        const v = values[f.key];
        if (v) draw(page, f, v, fonts);
      }
    });
  }

  if (out.getPageCount() === 0) throw new Error("None of the chosen forms are uploaded yet. Add them in Settings → Offer forms.");
  return { pdf: await out.save(), missing, layout };
}

/** True when pdf-lib can open the file for filling (locked "print only" PDFs can't be). */
export async function canFill(bytes: ArrayBuffer): Promise<{ ok: true; pages: number } | { ok: false; reason: string }> {
  try {
    const doc = await PDFDocument.load(bytes);
    // A scan or "print to image" copy has no text, only a picture of each page: it fills, but comes out soft and faded.
    const hasText = doc.getPages().some((page) => {
      const fonts = page.node.Resources()?.lookup(PDFName.of("Font"));
      return fonts instanceof PDFDict && fonts.keys().length > 0;
    });
    if (!hasText) return { ok: false, reason: "This PDF is a picture of the form (a scan or image copy), so it would print faded. Upload the original PDF from your forms software." };
    return { ok: true, pages: doc.getPageCount() };
  } catch (e) {
    const locked = /encrypt/i.test(String(e));
    return { ok: false, reason: locked ? "This PDF is locked against changes, so Highlander can't type on it." : "This file couldn't be opened as a PDF." };
  }
}
