"use server";

import { cookies } from "next/headers";
import { after } from "next/server";
import { alertHeart } from "@/lib/hub/alerts";
import { visitorCookie as cookieName, visitorOf } from "@/lib/homes/visitor";
import { addContactNote, ghlConfig, upsertContact } from "@/lib/hub/ghl";
import { findContact } from "@/lib/hub/ghl-pipeline";
import { applyEvent, buyerByToken, getBuyer, newMember, saveBuyer, whoIs, type BuyerEvent } from "@/lib/homes/store";

const KINDS: BuyerEvent["kind"][] = ["view", "save", "unsave", "pass", "unpass", "open", "share"];
/** Hearts and "Not for me" need the person to have given their phone and email first. */
const NEEDS_OPT_IN: BuyerEvent["kind"][] = ["save", "unsave", "pass", "unpass"];

/** A save, pass or look at a home, counted for whoever is on this phone (the buyer unless a member opted in). */
export async function homeEvent(token: string, mls: string, kind: BuyerEvent["kind"]): Promise<{ saved: string[]; passed: string[] } | { optIn: true } | null> {
  if (!KINDS.includes(kind) || !/^[A-Za-z0-9-]{1,20}$/.test(mls)) return null;
  const found = await buyerByToken(token);
  if (!found) return null;
  // Re-read just before writing so two quick taps don't drop each other.
  const b = (await getBuyer(found.id)) ?? found;
  const who = await visitorOf(token, b);
  if (!who && NEEDS_OPT_IN.includes(kind)) return { optIn: true };
  const m = who && who !== "owner" ? b.members?.find((x) => x.id === who) : null;
  const target = m ?? b;
  const wasSaved = target.saved.includes(mls);
  applyEvent(target, mls, kind);
  await saveBuyer(b);
  // A new heart: tell Steven right away (push + text to his cell), after the buyer's tap has answered.
  if (kind === "save" && !wasSaved) after(() => alertHeart({ buyerId: b.id, buyerName: b.name, by: m ? { id: m.id, name: m.name } : null, mls }));
  return { saved: target.saved, passed: target.passed };
}

const okEmail = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
const okPhone = (p: string) => p.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "").length === 10;

/**
 * Name, phone and email from the buyer's page, before their first heart or "Not for me". The buyer is matched
 * by their phone or email; anyone else is added under the buyer (and to GHL, with a note on both contacts).
 */
export async function homeOptIn(token: string, input: { name: string; phone: string; email: string }): Promise<{ ok: true; saved: string[]; passed: string[] } | { error: string }> {
  const name = input.name.trim().slice(0, 80);
  const phone = input.phone.trim();
  const email = input.email.trim().toLowerCase();
  if (!name) return { error: "Please add your name." };
  if (!okPhone(phone)) return { error: "Please enter a 10-digit mobile number." };
  if (!okEmail(email)) return { error: "Please enter a valid email." };
  const found = await buyerByToken(token);
  if (!found) return { error: "This link isn't active anymore." };
  const b = (await getBuyer(found.id)) ?? found;

  let who = whoIs(b, { phone, email });
  if (who === "owner") {
    b.ownerOptedInAt ??= new Date().toISOString();
  } else if (!who) {
    let contactId: string | null = null;
    if (ghlConfig()) {
      try {
        contactId = (await findContact(phone, email)) ?? (await upsertContact({ name, phone, email, tags: ["home search guest"], source: "Shared home link" }));
        const ownerContact = b.id.startsWith("g:") ? b.id.slice(2) : null;
        await Promise.all([
          addContactNote(contactId, `Opted in on ${b.name}'s home search link (stevenculebro.com) to save homes. Tracked under ${b.name} on Home alerts.`),
          ownerContact ? addContactNote(ownerContact, `${name} (${phone}, ${email}) opened this buyer's home search link and opted in. Their hearts are tracked under this buyer on Home alerts.`) : null,
        ]);
      } catch (e) {
        console.error("home opt-in: GHL", e instanceof Error ? e.message : "unknown error");
      }
    }
    who = newMember({ name, phone, email, contactId });
    b.members = [...(b.members ?? []), who];
  }
  await saveBuyer(b);
  (await cookies()).set(cookieName(token), who === "owner" ? "o" : who.id, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  const st = who === "owner" ? b : who;
  return { ok: true, saved: st.saved, passed: st.passed };
}
