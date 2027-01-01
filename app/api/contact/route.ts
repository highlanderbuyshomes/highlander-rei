import { NextRequest, NextResponse, after } from "next/server";
import { alertNewLead } from "@/lib/hub/alerts";
import { prisma } from "@/lib/prisma";
import { validateLeadRequest } from "@/lib/leadGuard";
import { consentRecord, readConsent } from "@/lib/site/consent";
import { addContactNote, addTags, ghlConfig, upsertContact } from "@/lib/hub/ghl";
import { addToNewLead } from "@/lib/hub/ghl-pipeline";
import type { BoardKey } from "@/lib/hub/boards";
import { attributionLines, readUtmParams, sanitizeLandingPath, sanitizeSlug, seoLeadSource } from "@/lib/seo/attribution";

const ROLES: Record<string, { label: string; board: BoardKey | null; tag: string }> = {
  seller: { label: "Seller", board: "sellers", tag: "seller" },
  buyer: { label: "Buyer", board: "buyers", tag: "buyer" },
  investor: { label: "Investor", board: "investors", tag: "investor" },
  agent: { label: "Agent / wholesaler", board: "agents", tag: "agent" },
  other: { label: "Other", board: null, tag: "website contact" },
};

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Contact Us form: saved as a lead, then into GHL on the right board with the opt-in on record. */
export async function POST(req: NextRequest) {
  let data: Record<string, unknown>;
  try {
    data = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const validation = validateLeadRequest(req, data);
  if (!validation.ok) {
    if (validation.status === 204) return new NextResponse(null, { status: 204 });
    return NextResponse.json({ error: validation.message }, { status: validation.status });
  }

  const role = ROLES[str(data.role)] ?? ROLES.other;
  const name = [str(data.firstName), str(data.lastName)].filter(Boolean).join(" ");
  const email = str(data.email);
  const phone = str(data.phone) || null;
  const address = str(data.address);
  const message = str(data.message);
  const landing = sanitizeLandingPath(data.landing);
  const sourceSlug = sanitizeSlug(data.sourceSlug);
  const utm = readUtmParams(
    new URLSearchParams(
      Object.fromEntries(
        ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]
          .map((key) => [key, str(data[key])])
          .filter(([, value]) => value),
      ),
    ),
  );
  const leadSource = seoLeadSource(sourceSlug);
  const consent = readConsent(data);
  const proof = consentRecord(consent, req, landing || "/contact");
  const formLabel = sourceSlug ? `${role.label} · Arizona SEO form` : `${role.label} · Contact Us form`;
  const body = [formLabel, address && `Property: ${address}`, message, ...attributionLines({ landing, sourceSlug, utm }), proof]
    .filter(Boolean)
    .join("\n");

  try {
    await prisma.lead.create({ data: { name: name || email, email, phone, message: body, type: role.tag, source: leadSource } });
  } catch (e) {
    console.error("contact: couldn't save lead", e instanceof Error ? e.message : "unknown error");
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  after(() => alertNewLead({ name: name || email, source: "Website · Contact Us", detail: role.tag }));

  // GHL is best effort: the lead above is already saved.
  if (ghlConfig()) {
    try {
      const tags = [
        "website contact",
        role.tag,
        sourceSlug && "seo lead",
        sourceSlug && `seo-${sourceSlug}`,
        consent.texts && "sms consent",
        consent.marketing && "sms marketing consent",
      ].filter(Boolean) as string[];
      const contactId = await upsertContact({ name, email, phone, source: "Highlander REI website", tags });
      await Promise.all([
        addContactNote(contactId, body),
        addTags(contactId, tags).catch(() => null),
        role.board ? addToNewLead(contactId, name || email, "Website · Contact Us", role.board).catch(() => false) : null,
      ]);
    } catch (e) {
      console.error("contact: couldn't add to GHL", e instanceof Error ? e.message : "unknown error");
    }
  }

  return NextResponse.json({ ok: true });
}
