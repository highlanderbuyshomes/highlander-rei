import { NextRequest, NextResponse, after } from "next/server";
import { alertNewLead } from "@/lib/hub/alerts";
import { prisma } from "@/lib/prisma";
import { validateLeadRequest } from "@/lib/leadGuard";
import { consentRecord, readConsent } from "@/lib/site/consent";

export async function POST(req: NextRequest) {
  try {
    const data = await req.json();
    const validation = validateLeadRequest(req, data);
    if (!validation.ok) {
      if (validation.status === 204) return new NextResponse(null, { status: 204 });
      return NextResponse.json({ error: validation.message }, { status: validation.status });
    }

    const { firstName, lastName, email, phone, address, message, type } = data;
    // Proof of text opt-in for 10DLC (both boxes start unchecked).
    const consent = consentRecord(readConsent(data), req, "/buy/find-home");
    const body = address ? `Property: ${address}${message ? ` — ${message}` : ""}` : (message ?? null);

    await prisma.lead.create({
      data: {
        name:    [firstName, lastName].filter(Boolean).join(" ") || email,
        email,
        phone:   phone   ?? null,
        message: [body, consent].filter(Boolean).join("\n") || null,
        type:    type    ?? "buyer",
        source:  "highlander-rei",
      },
    });
    after(() => alertNewLead({ name: [firstName, lastName].filter(Boolean).join(" ") || email, source: "Website · Buyer" }));

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Buyer inquiry error:", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
