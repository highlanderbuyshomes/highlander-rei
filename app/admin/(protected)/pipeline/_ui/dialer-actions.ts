"use server";

// Copied from the THC admin's src/app/admin/buyer-list/dialer-actions.ts (deal emails left behind).

import { rowGhlContact } from "@/lib/hub/dialer-store";
import { requireHubAdmin } from "@/lib/hub/auth";
import { ensureSchema, sql } from "@/lib/hub/db";
import { addContactNote, addTags, cleanTags, getContact, getNotes, ghlConfig, removeTags, sendSms, setDnd, updateContact, upsertContact, type GhlContact, type GhlNote } from "@/lib/hub/ghl";
import { FIELD } from "@/lib/hub/buyer-records";
import type { DirectoryBuyer } from "@/lib/hub/buyer-directory";
import { buyBoxFieldIds, buyerRecord, buyersPipeline, cardOf, ensureGhlContact, loadBuyerRecords, patchMirrorOpp, refreshGhlBuyers, setMirrorCard } from "@/lib/hub/ghl-buyers";
import { moveOpp, placeContact } from "@/lib/hub/ghl-pipeline";
import { bookAppointment, calendarConnected } from "@/lib/hub/google-calendar";
import { sendContactText } from "./actions";
import {
  AGENT_CARD_RESULTS, BUYER_TYPES, boardOutcomes, formatPriceRange, MEETING_MODES, outcome, resultKind, stageFor, WALKTHROUGH_REMINDERS,
  type BuyBox, type CallLog, type MeetingMode, type OutcomeOption, type Person,
} from "./dialer-shared";
import { boardOf, type BoardKey } from "@/lib/hub/boards";

type Result = { error?: string };
/** Localhost without GHL: sends are skipped (nothing leaves) so the dialer's flow can still be tried. Never in production. */
const previewOnly = () => process.env.NODE_ENV === "development" && !ghlConfig();
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Every logged call for these buyers, newest first, for the session's skip rules and each buyer's history. */
export async function dialerHistory(buyerIds: string[]): Promise<Record<string, CallLog[]>> {
  await requireHubAdmin();
  if (!buyerIds.length) return {};
  await ensureSchema();
  const rows = await sql`SELECT buyer_id, outcome, phone_status, note, by_name, at FROM hub_buyer_calls WHERE buyer_id = ANY(${buyerIds}) ORDER BY at DESC`;
  const out: Record<string, CallLog[]> = {};
  for (const r of rows)
    (out[r.buyer_id as string] ??= []).push({ at: Number(r.at), outcome: r.outcome, status: r.phone_status ?? null, note: r.note ?? null, by: r.by_name ?? null });
  return out;
}

/** Pipeline cards → the same buyer records List View shows (buy box, notes, deals), by GHL contact. */
export async function dialerBuyers(contactIds: string[], board: BoardKey = "buyers"): Promise<DirectoryBuyer[]> {
  await requireHubAdmin();
  const want = new Set(contactIds);
  const { buyers } = await loadBuyerRecords(board);
  return buyers.filter((b) => b.contactId && want.has(b.contactId));
}

/** An inbox thread's record: by GHL contact ("ghl:<id>"), record id, then phone or email. */
export async function inboxBuyer(rowId: string, phone: string | null, email: string | null, board: BoardKey = "buyers"): Promise<DirectoryBuyer | null> {
  await requireHubAdmin();
  const { buyers } = await loadBuyerRecords(board);
  const cid = rowId.startsWith("ghl:") ? rowId.slice(4) : null;
  const digits = (p: string | null) => (p ?? "").replace(/\D/g, "").slice(-10);
  return (
    (cid && buyers.find((b) => b.contactId === cid)) ||
    buyers.find((b) => b.id === rowId) ||
    (digits(phone) && buyers.find((b) => digits(b.phone) === digits(phone))) ||
    (email && buyers.find((b) => b.email?.toLowerCase() === email.toLowerCase())) ||
    null
  );
}

/**
 * The stage each call result moves a card to: results whose name matches one of the board's pipeline stages
 * ("Walkthrough Scheduled" ↔ "Scheduled walkthrough"). The rest just log the call.
 */
async function resultStages(board: BoardKey = "buyers"): Promise<Record<string, { id: string; name: string }>> {
  const p = await buyersPipeline(board).catch(() => null);
  const out: Record<string, { id: string; name: string }> = {};
  for (const o of boardOutcomes(board)) {
    const s = p ? stageFor(o.label, p.stages) : null;
    if (s) out[o.id] = { id: s.id, name: s.name };
  }
  // "New Lead" with no stage of that name: the board's first stage.
  if (board === "agents" && !out["agent:new-lead"] && p?.stages.length) {
    const first = [...p.stages].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))[0];
    out["agent:new-lead"] = { id: first.id, name: first.name };
  }
  return out;
}

/** What a session needs up front: result → stage moves, and the board's result buttons. */
export async function dialerContext(board: BoardKey = "buyers"): Promise<{
  stages: Record<string, { id: string; name: string }>;
  outcomes?: OutcomeOption[];
  /** The appointments Google Calendar is connected (appointment and walkthrough results go on it). */
  calendar: boolean;
}> {
  await requireHubAdmin();
  const [stages, calendar] = await Promise.all([resultStages(board), calendarConnected()]);
  return { stages, calendar, outcomes: boardOutcomes(board) };
}

/** The contact's GHL contact id: texts and notes go there. Made from the record when missing. */
async function contactFor(buyerId: string, contactId: string | null, board: BoardKey = "buyers") {
  if (contactId) return contactId;
  // A row of an uploaded Dialer list: its contact is made from the row.
  const fromRow = await rowGhlContact(buyerId);
  if (fromRow) return fromRow;
  const b = await buyerRecord(buyerId, board);
  if (!b) throw new Error("Buyer not found");
  return ensureGhlContact(b);
}

const person = (c: GhlContact): Person => ({
  contactId: c.id,
  firstName: c.firstName ?? "",
  lastName: c.lastName ?? "",
  phone: c.phone ?? "",
  email: c.email ?? "",
});

/** The buyer's main contact and anyone else at their company linked to them. */
export async function dialerPeople(buyerId: string, contactId: string | null): Promise<Result & { main?: Person | null; others?: Person[] }> {
  await requireHubAdmin();
  if (previewOnly()) return { main: null, others: [] };
  try {
    await ensureSchema();
    const rows = (await sql`SELECT contact_id FROM hub_buyer_contacts WHERE buyer_id = ${buyerId} ORDER BY at`) as { contact_id: string }[];
    const [main, ...others] = await Promise.all([contactId ? getContact(contactId).catch(() => null) : null, ...rows.map((r) => getContact(r.contact_id).catch(() => null))]);
    return { main: main ? person(main) : null, others: others.filter((c): c is GhlContact => !!c).map(person) };
  } catch (e) {
    return { error: message(e) };
  }
}

const patchOf = (p: Person) => ({ firstName: p.firstName.trim(), lastName: p.lastName.trim(), phone: p.phone.trim(), email: p.email.trim() });

/** Save the main contact's name, phone and email to GHL (their contact is made when missing). */
export async function saveMainPerson(buyerId: string, contactId: string | null, p: Person, board: BoardKey = "buyers"): Promise<Result & { contactId?: string }> {
  await requireHubAdmin();
  if (!p.firstName.trim() && !p.lastName.trim()) return { error: "Add a name" };
  if (previewOnly()) return { contactId: contactId ?? undefined };
  try {
    const cid = await contactFor(buyerId, contactId, board);
    await updateContact(cid, patchOf(p));
    await refreshGhlBuyers([cid], board);
    return { contactId: cid };
  } catch (e) {
    return { error: message(e) };
  }
}

/** Change just the email on their GHL contact (made when missing). */
export async function saveBuyerEmail(buyerId: string, contactId: string | null, email: string, board: BoardKey = "buyers"): Promise<Result & { contactId?: string }> {
  await requireHubAdmin();
  const e = email.trim();
  if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return { error: "That email doesn't look right" };
  if (previewOnly()) return { contactId: contactId ?? undefined };
  try {
    const cid = await contactFor(buyerId, contactId, board);
    await updateContact(cid, { email: e });
    await refreshGhlBuyers([cid], board);
    return { contactId: cid };
  } catch (e) {
    return { error: message(e) };
  }
}

/** Add someone else at the buyer's company (or save changes to one already added). */
export async function savePerson(buyerId: string, company: string | null, p: Person): Promise<Result & { person?: Person }> {
  await requireHubAdmin();
  const name = [p.firstName, p.lastName].map((x) => x.trim()).filter(Boolean).join(" ");
  if (!name) return { error: "Add a name" };
  if (!p.phone.trim() && !p.email.trim()) return { error: "Add a phone or email" };
  if (previewOnly()) return { person: { ...p, contactId: p.contactId ?? `local-${Date.now()}` } };
  try {
    let cid = p.contactId;
    if (cid) await updateContact(cid, patchOf(p));
    else {
      cid = await upsertContact({ name, phone: p.phone.trim() || null, email: p.email.trim() || null, company });
      await ensureSchema();
      await sql`INSERT INTO hub_buyer_contacts (buyer_id, contact_id, at) VALUES (${buyerId}, ${cid}, ${Date.now()}) ON CONFLICT DO NOTHING`;
    }
    return { person: { ...p, contactId: cid } };
  } catch (e) {
    return { error: message(e) };
  }
}

/** Unlink a person from this buyer. Their GHL contact stays. */
export async function removePerson(buyerId: string, contactId: string): Promise<Result> {
  await requireHubAdmin();
  if (previewOnly()) return {};
  try {
    await ensureSchema();
    await sql`DELETE FROM hub_buyer_contacts WHERE buyer_id = ${buyerId} AND contact_id = ${contactId}`;
    return {};
  } catch (e) {
    return { error: message(e) };
  }
}

/** Add or remove a buyer type by hand: a GHL tag on their contact (made when missing). */
/** Off: `drop` is every tag that made the type show (e.g. "Wholesaler" as well as "wholesaler"). */
export async function setBuyerType(
  buyerId: string,
  contactId: string | null,
  typeId: string,
  on: boolean,
  drop: string[] = [],
  board: BoardKey = "buyers",
): Promise<Result & { contactId?: string }> {
  await requireHubAdmin();
  const t = BUYER_TYPES.find((x) => x.id === typeId);
  if (!t) return { error: "Unknown buyer type" };
  if (previewOnly()) return { contactId: contactId ?? undefined };
  try {
    const cid = await contactFor(buyerId, contactId, board);
    if (on) await addTags(cid, [t.tag]);
    else await removeTags(cid, [...new Set([t.tag, ...drop])]);
    await refreshGhlBuyers([cid], board);
    return { contactId: cid };
  } catch (e) {
    return { error: message(e) };
  }
}

/** The buyer's GHL notes, newest first (call logs land here too). Empty without a contact or GHL. */
/** Adds and removes tags on the contact in GHL (made from the record if missing). Returns the contact's tags. */
export async function dialerTags(buyerId: string, contactId: string | null, add: string[], remove: string[], board: BoardKey = "buyers"): Promise<Result & { tags?: string[]; contactId?: string }> {
  await requireHubAdmin();
  try {
    const cid = await contactFor(buyerId, contactId, board);
    let tags: string[] | undefined;
    if (add.length) tags = await addTags(cid, add);
    if (remove.length) tags = await removeTags(cid, remove);
    await refreshGhlBuyers([cid], board).catch(() => null);
    return { tags, contactId: cid };
  } catch (e) {
    return { error: message(e) };
  }
}

export async function dialerNotes(contactId: string | null): Promise<Result & { notes?: GhlNote[] }> {
  await requireHubAdmin();
  if (!contactId || !ghlConfig()) return { notes: [] };
  try {
    return { notes: (await getNotes(contactId)).sort((a, b) => b.at - a.at) };
  } catch (e) {
    return { error: message(e) };
  }
}

/** A note written on the call screen, saved to their GHL contact (made when missing). */
export async function dialerNote(buyerId: string, contactId: string | null, body: string, board: BoardKey = "buyers"): Promise<Result & { note?: GhlNote; contactId?: string }> {
  const me = await requireHubAdmin();
  const text = body.trim();
  if (!text) return { error: "Write a note first" };
  const signed = `${text}\n— ${me.name}`;
  if (previewOnly()) return { note: { id: `local-${Date.now()}`, body: signed, at: Date.now() }, contactId: contactId ?? undefined };
  try {
    const cid = await contactFor(buyerId, contactId, board);
    return { note: await addContactNote(cid, signed), contactId: cid };
  } catch (e) {
    return { error: message(e) };
  }
}

/** What an appointment or walkthrough result adds: when (epoch ms), how a seller meets, the walkthrough property. */
export type Booking = { at: number; mode?: MeetingMode | null; address?: string | null };

/**
 * Log a call: saved here for the session rules, written to the contact's GHL notes so every view and GHL
 * itself show it, tagged for phone statuses that carry a tag (wrong number, DNC…), and, when the result
 * matches a stage on the board's pipeline, the card moves there.
 * - Appointment Scheduled (Sellers): on the appointments Google Calendar, in person or over the phone.
 * - Walkthrough Scheduled (Investors): on the calendar, plus reminder texts with the address 1 hour and 30 minutes before.
 * - Do not call: tagged and GHL Do Not Disturb turned on, so no board (or GHL) calls them again.
 */
export async function logCall(
  buyerId: string,
  contactId: string | null,
  result: { outcome: string | null; status: string | null },
  note: string,
  board: BoardKey = "buyers",
  booking?: Booking | null,
  /** For someone not on the board yet (a Deal Search listing agent): their card's name and a note on what the call was about. */
  extra?: { name?: string; about?: string } | null,
): Promise<Result & { log?: CallLog; contactId?: string; movedTo?: string }> {
  const me = await requireHubAdmin();
  const o = outcome(result.outcome);
  const st = outcome(result.status);
  if (!o && !st) return { error: "Pick a call outcome or phone status" };
  const kind = resultKind(o?.id);
  const at = booking?.at && Number.isFinite(booking.at) ? booking.at : null;
  const address = booking?.address?.trim() || null;
  const mode = MEETING_MODES.find((m) => m.id === booking?.mode) ?? null;
  if (kind && !at) return { error: kind === "walkthrough" ? "Pick the walkthrough date and time" : "Pick the appointment date and time" };
  if (kind === "walkthrough" && !address) return { error: "Add the property address for the walkthrough" };
  const log: CallLog = { at: Date.now(), outcome: (o ?? st)!.id, status: st?.id ?? null, note: note.trim() || null, by: me.name };
  try {
    await ensureSchema();
    const cid = await contactFor(buyerId, contactId, board).catch(() => null);
    await sql`INSERT INTO hub_buyer_calls (id, buyer_id, contact_id, outcome, phone_status, note, by_name, at)
      VALUES (${crypto.randomUUID()}, ${buyerId}, ${cid}, ${log.outcome}, ${log.status}, ${log.note}, ${log.by}, ${log.at})`;
    let movedTo: string | undefined;
    // Problems after the call is saved don't lose the log; they come back as a warning.
    const warnings: string[] = [];
    const when = kind && at ? appointmentTime(at) : null;
    const person = kind ? (await buyerRecord(buyerId, board).catch(() => null))?.name || boardOf(board).Noun : "";
    if (kind && at) {
      const title = kind === "walkthrough" ? `Walkthrough: ${address} (${person})` : `Appointment${mode ? ` (${mode.label})` : ""}: ${person}`;
      await bookAppointment({
        start: at,
        title,
        description: [`Booked on a call by ${log.by ?? "the team"}.`, mode && `Meeting: ${mode.label}`, address && `Property: ${address}`, log.note].filter(Boolean).join("\n\n"),
      }).catch((e) => warnings.push(`it isn't on the calendar: ${message(e)}`));
    }
    if (cid) {
      const what = [o?.label, st && st !== o ? st.label : null].filter(Boolean).join(" · ");
      const detail = when && [kind === "walkthrough" ? `Walkthrough: ${when}` : `Appointment: ${when}`, mode?.label, address].filter(Boolean).join(" · ");
      await addContactNote(cid, [`Call: ${what}${log.by ? ` (${log.by})` : ""}`, extra?.about, detail, log.note].filter(Boolean).join("\n"));
      const tags = [o?.tag, st?.tag].filter((t): t is string => !!t);
      if (tags.length) await addTags(cid, tags);
      if (st?.id === "dnc") await setDnd(cid).catch((e) => warnings.push(`Do Not Disturb isn't on in GHL: ${message(e)}`));
      if (kind === "walkthrough" && at && address) {
        const reminders = WALKTHROUGH_REMINDERS.filter((before) => at - before > Date.now() + 60_000);
        for (const before of reminders) {
          await sendSms(cid, walkthroughText(person, address, at, before), at - before).catch((e) => warnings.push(`a reminder text wasn't scheduled: ${message(e)}`));
        }
        if (reminders.length < WALKTHROUGH_REMINDERS.length) warnings.push("it's too soon for every reminder text, so only the later ones were scheduled");
      }
      const stage = o ? (await resultStages(board))[o.id] : undefined;
      if (stage) {
        const card = await cardOf(cid, board);
        if (card?.id) {
          await moveOpp(card.id, stage.id);
          await patchMirrorOpp(card.id, { stageId: stage.id, status: "open" }, board);
          movedTo = stage.name;
        } else if (board !== "agents" || AGENT_CARD_RESULTS.has(o!.id)) {
          const b = await buyerRecord(buyerId, board).catch(() => null);
          await setMirrorCard(cid, { id: await placeContact(cid, extra?.name || b?.name || boardOf(board).Noun, stage.id, board), stageId: stage.id }, board);
          movedTo = stage.name;
        }
      }
      await refreshGhlBuyers([cid], board);
    }
    return { log, contactId: cid ?? undefined, movedTo, error: warnings.length ? `Call saved, but ${warnings.join("; ")}` : undefined };
  } catch (e) {
    return { error: message(e), log };
  }
}

/** The reminder text before a walkthrough: "…your walkthrough at 123 Main St is in 1 hour (3:00 PM AZ)…". */
function walkthroughText(name: string, address: string, at: number, before: number) {
  const first = name.trim().split(/\s+/)[0];
  const time = new Date(at).toLocaleTimeString("en-US", { timeZone: "America/Phoenix", hour: "numeric", minute: "2-digit" });
  const lead = before >= 60 * 60_000 ? `in ${before / 3_600_000} hour${before === 3_600_000 ? "" : "s"}` : `in ${before / 60_000} minutes`;
  return `Hi${first && first !== "Investor" ? ` ${first}` : ""}, a reminder that your walkthrough at ${address} is ${lead} (${time} AZ). Reply here if anything changes. – Highlander`;
}

/** "Tue, Dec 23, 3:00 PM AZ" in Arizona time, for the GHL note. */
const appointmentTime = (at: number) =>
  new Date(at).toLocaleString("en-US", { timeZone: "America/Phoenix", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " AZ";

/** Text them from our GHL number while on the call. */
export async function dialerText(buyerId: string, contactId: string | null, text: string, board: BoardKey = "buyers"): Promise<Result & { contactId?: string }> {
  await requireHubAdmin();
  if (!text.trim()) return { error: "Write a message" };
  if (previewOnly()) return { contactId: contactId ?? undefined };
  try {
    const cid = await contactFor(buyerId, contactId, board);
    const res = await sendContactText(cid, text.trim());
    return { ...res, contactId: cid };
  } catch (e) {
    return { error: message(e) };
  }
}

/**
 * Save the buy box edited in a call session to the buyer's GHL contact (the record both Buyers views read),
 * making the contact when missing. Areas also go on as tags, like the pipeline card's area picker.
 * Answers with the buyer as every view now shows them.
 */
export async function saveBuyBox(
  buyerId: string,
  contactId: string | null,
  box: BuyBox,
  wasAreas: string[],
  board: BoardKey = "buyers",
): Promise<Result & { buyer?: DirectoryBuyer; contactId?: string }> {
  await requireHubAdmin();
  // Localhost without GHL: act saved so the screen behaves like production, write nothing.
  if (previewOnly()) return { contactId: contactId ?? `local-${buyerId}` };
  try {
    const cid = await contactFor(buyerId, contactId, board);
    const ids = await buyBoxFieldIds(true);
    const join = (xs: string[]) => xs.map((x) => x.trim()).filter(Boolean).join(", ");
    const num = (n: number | null) => (n == null ? "" : String(n));
    const values: Record<string, string> = {
      [FIELD.areas]: join(box.areas),
      [FIELD.priceRange]: join(formatPriceRange(box.priceMin, box.priceMax)),
      [FIELD.propertyTypes]: join(box.propertyTypes),
      [FIELD.strategy]: join(box.strategies),
      [FIELD.funding]: box.funding.trim(),
      [FIELD.closeTime]: box.closeTime.trim(),
      [FIELD.proofOfFunds]: box.proofOfFunds.trim(),
      [FIELD.titleCompany]: box.titleCompany.trim(),
      [FIELD.minBeds]: num(box.minBeds),
      [FIELD.minBaths]: num(box.minBaths),
      [FIELD.minSqft]: num(box.minSqft),
      [FIELD.maxSqft]: num(box.maxSqft),
      [FIELD.minYear]: num(box.minYear),
    };
    const customFields = Object.entries(values)
      .filter(([k]) => ids.has(k))
      .map(([k, v]) => ({ id: ids.get(k)!, field_value: v }));
    await updateContact(cid, { customFields });
    const now = new Set(cleanTags(box.areas));
    const was = new Set(cleanTags(wasAreas));
    const added = [...now].filter((t) => !was.has(t));
    const removed = [...was].filter((t) => !now.has(t));
    if (added.length) await addTags(cid, added);
    if (removed.length) await removeTags(cid, removed);
    await refreshGhlBuyers([cid], board);
    return { buyer: (await buyerRecord(buyerId, board)) ?? undefined, contactId: cid };
  } catch (e) {
    return { error: message(e) };
  }
}
