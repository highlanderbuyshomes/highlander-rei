import { NextRequest, NextResponse } from "next/server";
import {
  buyerLeadNurtureSequence,
  getBuyerLeadNurtureEmail,
  renderEmailHtml,
  renderEmailText,
  serializeBuyerLeadNurtureSequence,
} from "@/lib/email-sequences/buyer-lead-nurture";

export async function GET(req: NextRequest) {
  const format = req.nextUrl.searchParams.get("format") ?? "json";
  const id = req.nextUrl.searchParams.get("id");
  const message = id ? getBuyerLeadNurtureEmail(id) : null;

  if (id && !message) {
    return NextResponse.json({ error: "Email not found" }, { status: 404 });
  }

  if (format === "html") {
    if (!message) {
      return NextResponse.json({ error: "Pass an email id for HTML output" }, { status: 400 });
    }

    return new NextResponse(renderEmailHtml(message), {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  if (format === "text") {
    if (!message) {
      return NextResponse.json({ error: "Pass an email id for text output" }, { status: 400 });
    }

    return new NextResponse(renderEmailText(message), {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  if (message) {
    return NextResponse.json({
      sequenceId: buyerLeadNurtureSequence.id,
      message: {
        ...message,
        text: renderEmailText(message),
        html: renderEmailHtml(message),
      },
    });
  }

  return NextResponse.json(serializeBuyerLeadNurtureSequence());
}
