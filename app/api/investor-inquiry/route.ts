import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { validateLeadRequest } from "@/lib/leadGuard";

export async function POST(req: NextRequest) {
  try {
    const data = await req.json();
    const validation = validateLeadRequest(req, data);
    if (!validation.ok) {
      if (validation.status === 204) return new NextResponse(null, { status: 204 });
      return NextResponse.json({ error: validation.message }, { status: validation.status });
    }

    const { firstName, lastName, email, phone, message, smsConsent } = data;
    // Proof of text opt-in for 10DLC: the box is unchecked by default.
    const consent = smsConsent === "yes" ? `SMS consent: yes (${new Date().toISOString()}, web form)` : null;

    await prisma.lead.create({
      data: {
        name:    [firstName, lastName].filter(Boolean).join(" ") || email,
        email,
        phone:   phone   ?? null,
        message: [message, consent].filter(Boolean).join("\n") || null,
        type:    "investor",
        source:  "highlander-rei",
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Investor inquiry error:", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
