"use server";

// Copied from the THC admin's src/app/admin/actions.ts: only what the Pipeline views call. GHL is the only
// source; tasks, deals and lead (seller CRM) actions were left behind.
import { after } from "next/server";
import { ensureSchema, kvGet, kvSet, sql } from "@/lib/hub/db";
import { requireHubAdmin } from "@/lib/hub/auth";
import {
  addContactNote,
  addTags,
  addTask as addGhlTask,
  cleanTags,
  createCustomField,
  customFields,
  fieldValue,
  contactName,
  getContact,
  type GhlContact,
  ghlConfig,
  getNotes,
  getTasks,
  getTexts,
  locationTags,
  removeTags,
  sendSmsFrom,
  setConversationUnread,
  setTaskDone,
  updateContact,
  upsertContact,
  type ContactPatch,
  type GhlField,
  type GhlNote,
  type GhlTask,
  type GhlText,
} from "@/lib/hub/ghl";
import { ghlRowId, syncGhlContact, syncGhlInbox } from "@/lib/hub/ghl-inbox";
import { buyerRecord, cardOf, contactOfOpp, dropMirrorOpp, ensureGhlContact, homeStage, patchMirrorContactTags, patchMirrorOpp, refreshGhlBuyers, setMirrorCard, syncGhlBuyers } from "@/lib/hub/ghl-buyers";
import { contactSheet, findContact, knownCities, loadPipeline, moveContactToBoard, moveOpp, placeContact, setOppName, vipStageId, type Opp } from "@/lib/hub/ghl-pipeline";
import { revalidateBoards } from "@/lib/hub/revalidate-boards";
import { notifyMove } from "@/lib/hub/move-alert";
import { boardOf, type BoardKey } from "@/lib/hub/boards";
import { fromOptions, recordSent, resolveFrom, saveFrom, sentFrom, type FromOptions } from "@/lib/hub/sms-from";
import { bookAppointment, calendarConnected } from "@/lib/hub/google-calendar";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function refreshBuyers() {
  await requireHubAdmin();
  const res = await syncGhlInbox();
  revalidateBoards();
  return res;
}

type Result = { error?: string };
const failed = (e: unknown): Result => ({ error: e instanceof Error ? e.message : String(e) });
const ghlContactOf = (rowId: string) => (rowId.startsWith("ghl:") ? rowId.slice(4) : null);

/**
 * Text a GHL contact from the inbox; the sent text shows in the thread right away. It goes out from `from`
 * when one was picked for this text, else the contact's saved number, else the board's pipeline number.
 */
export async function sendGhlReply(rowId: string, message: string, opts: { from?: string | null; board?: BoardKey } = {}): Promise<Result> {
  await requireHubAdmin();
  const contactId = ghlContactOf(rowId);
  const text = message.trim();
  if (!contactId || !text) return { error: "Nothing to send" };
  try {
    const number = await resolveFrom(contactId, opts.board ?? "buyers", opts.from).catch(() => null);
    const res = await sendSmsFrom(contactId, text, number);
    if (number && res.messageId) await recordSent(contactId, res.messageId, number).catch(() => {});
    const now = Date.now();
    // Without an id from GHL the row is a placeholder the next sync replaces with the real one.
    const activityId = res.messageId ? `ghl:${res.messageId}` : `ghl:local:${crypto.randomUUID()}`;
    // Stored only for conversations already in the inbox (they've replied before).
    await sql`INSERT INTO hub_buyer_replies (activity_id, buyer_id, body, at, outgoing, status, line)
      SELECT ${activityId}, ${rowId}, ${text}, ${now}, true, 'pending', ${number} WHERE EXISTS (SELECT 1 FROM hub_buyers WHERE id = ${rowId})
      ON CONFLICT (activity_id) DO NOTHING`;
    await sql`UPDATE hub_buyers SET last_touch = ${now}, ghl_conv = COALESCE(${res.conversationId ?? null}, ghl_conv) WHERE id = ${rowId}`;
    // Replying means it's been read, in both inboxes.
    await markRead(rowId, now, false);
    revalidateBoards();
    return {};
  } catch (e) {
    return failed(e);
  }
}

/** Store the team's read position and mirror it to GHL's inbox so the unread badge matches there. */
async function markRead(rowId: string, at: number | null, unread: boolean) {
  await sql`
    INSERT INTO hub_buyer_marks (buyer_id, read_at) VALUES (${rowId}, ${at})
    ON CONFLICT (buyer_id) DO UPDATE SET read_at = EXCLUDED.read_at`;
  if (!ghlContactOf(rowId)) return;
  const [b] = await sql`SELECT ghl_conv FROM hub_buyers WHERE id = ${rowId}`;
  // Best effort: our own read state already saved.
  if (b?.ghl_conv) await setConversationUnread(b.ghl_conv, unread).catch(() => {});
}

export type GhlThreadState = { tags?: string[]; dnd?: boolean; notes?: GhlNote[]; error?: string };

/**
 * Pull one open GHL conversation straight from GHL: new texts, delivery statuses, and the
 * contact's current tags and do-not-disturb. `notes` also loads the contact's GHL notes.
 */
export async function syncGhlThread(rowId: string, notes = false): Promise<GhlThreadState> {
  await requireHubAdmin();
  const contactId = ghlContactOf(rowId);
  if (!contactId) return {};
  const fingerprint = async () =>
    (
      await sql`SELECT md5(coalesce(string_agg(r.activity_id || coalesce(r.status, ''), ',' ORDER BY r.activity_id), '') || (SELECT array_to_string(tags, ',') || dnd::text FROM hub_buyers WHERE id = ${rowId})) AS h
        FROM hub_buyer_replies r WHERE r.buyer_id = ${rowId}`
    )[0]?.h as string;
  try {
    const before = await fingerprint();
    const [state, list] = await Promise.all([syncGhlContact(contactId), notes ? getNotes(contactId) : undefined]);
    if ((await fingerprint()) !== before) revalidateBoards();
    return { tags: state.tags, dnd: state.dnd, notes: list };
  } catch (e) {
    return failed(e);
  }
}

type TagResult = Result & { tags?: string[] };

/** Add or remove a tag on a GHL contact; the answer is the contact's tag list as GHL now has it. */
export async function setGhlContactTag(contactId: string, tag: string, on: boolean, board: BoardKey = "buyers"): Promise<TagResult> {
  await requireHubAdmin();
  const [t] = cleanTags([tag]);
  if (!contactId || !t) return { error: "Empty tag" };
  try {
    const tags = on ? await addTags(contactId, [t]) : await removeTags(contactId, [t]);
    await sql`UPDATE hub_buyers SET tags = ${tags} WHERE id = ${ghlRowId(contactId)}`;
    await patchMirrorContactTags(contactId, tags).catch((e) => console.error("patchMirrorContactTags", e));
    await refreshGhlBuyers([contactId], board);
    revalidateBoards();
    return { tags };
  } catch (e) {
    return failed(e);
  }
}

/** Tag an inbox conversation's GHL contact. */
export async function setBuyerTag(rowId: string, tag: string, on: boolean, board: BoardKey = "buyers"): Promise<TagResult> {
  const contactId = ghlContactOf(rowId);
  if (!contactId) return { error: "Not a GHL contact" };
  return setGhlContactTag(contactId, tag, on, board);
}

/** Every tag in the GHL sub-account, for the tag picker. */
export async function ghlTagOptions(): Promise<string[]> {
  await requireHubAdmin();
  return locationTags().catch(() => []);
}

export async function loadGhlNotes(contactId: string): Promise<Result & { notes?: GhlNote[] }> {
  await requireHubAdmin();
  try {
    return { notes: await getNotes(contactId) };
  } catch (e) {
    return failed(e);
  }
}

export type ContactCard = {
  texts?: GhlText[];
  tasks?: GhlTask[];
  /** Every contact custom field in GHL, with this buyer's value. */
  fields?: (GhlField & { value: string | string[] })[];
  dnd?: boolean;
  /** Buying areas (lowercase) and the place names to suggest when adding one. */
  areas?: string[];
  areaOptions?: string[];
  contact?: { firstName: string; lastName: string; phone: string; email: string; companyName: string; city: string; state: string };
  added?: number | null;
  error?: string;
};

/**
 * Everything the pipeline card shows beyond the board: the text conversation, follow-ups and
 * the contact's filled-in custom fields (buy box). `textsOnly` is the 20-second refresh.
 */
export async function loadContactCard(contactId: string, textsOnly = false): Promise<ContactCard> {
  await requireHubAdmin();
  try {
    // Texts sent from Highlander carry the number they went out from, even when GHL doesn't say.
    const tag = (texts: GhlText[], sent: Record<string, string>) => texts.map((t) => (t.via || !sent[t.id] ? t : { ...t, via: sent[t.id] }));
    if (textsOnly) {
      const [t, sent] = await Promise.all([getTexts(contactId), sentFrom(contactId)]);
      return { texts: tag(t.texts, sent) };
    }
    const [contact, names, tasks, thread0, sent] = await Promise.all([
      getContact(contactId),
      customFields().catch(() => [] as GhlField[]),
      getTasks(contactId).catch(() => [] as GhlTask[]),
      getTexts(contactId),
      sentFrom(contactId),
    ]);
    const thread = { ...thread0, texts: tag(thread0.texts, sent) };
    // Opening the card counts as reading their texts, here and in GHL.
    const lastIn = thread.texts.findLast((t) => !t.out);
    if (lastIn) {
      await sql`INSERT INTO hub_buyer_marks (buyer_id, read_at) VALUES (${ghlRowId(contactId)}, ${lastIn.at})
        ON CONFLICT (buyer_id) DO UPDATE SET read_at = GREATEST(COALESCE(hub_buyer_marks.read_at, 0), EXCLUDED.read_at)`;
      if (thread.conversationId) await setConversationUnread(thread.conversationId, false).catch(() => {});
    }
    return {
      texts: thread.texts,
      tasks,
      areas: areasOf(contact, names).map((a) => a.toLowerCase()),
      areaOptions: await areaOptions(),
      fields: names.filter((f) => !/FILE|SIGNATURE/.test(f.type) && !isAreasField(f)).map((f) => ({ ...f, value: fieldValue(contact, f.id) })),
      dnd: !!contact.dnd,
      contact: {
        firstName: contact.firstName ?? "",
        lastName: contact.lastName ?? "",
        phone: contact.phone ?? "",
        email: contact.email ?? "",
        companyName: contact.companyName ?? "",
        city: contact.city ?? "",
        state: contact.state ?? "",
      },
      added: contact.dateAdded ? new Date(contact.dateAdded).getTime() : null,
    };
  } catch (e) {
    return failed(e);
  }
}

/** Text a GHL contact from the pipeline card. */
export async function sendContactText(contactId: string, message: string, opts: { from?: string | null; board?: BoardKey } = {}): Promise<Result> {
  return sendGhlReply(ghlRowId(contactId), message, opts);
}

/** The numbers a contact can be texted from, the board's pipeline number, and the contact's saved pick. */
export async function textFromOptions(contactId: string, board: BoardKey): Promise<FromOptions & Result> {
  await requireHubAdmin();
  try {
    return await fromOptions(contactId, board);
  } catch (e) {
    return { lines: [], pipeline: null, saved: null, ...failed(e) };
  }
}

/** "Always for this contact" (null: back to the pipeline number). */
export async function saveTextFrom(contactId: string, number: string | null): Promise<Result> {
  await requireHubAdmin();
  try {
    await saveFrom(contactId, number);
    return {};
  } catch (e) {
    return failed(e);
  }
}

export async function addFollowUp(contactId: string, title: string, due: number): Promise<Result & { task?: GhlTask }> {
  await requireHubAdmin();
  if (!title.trim() || !Number.isFinite(due)) return { error: "A follow-up needs a title and a date" };
  try {
    return { task: await addGhlTask(contactId, title.trim(), due) };
  } catch (e) {
    return failed(e);
  }
}

export async function setFollowUpDone(contactId: string, taskId: string, done: boolean): Promise<Result> {
  await requireHubAdmin();
  try {
    await setTaskDone(contactId, taskId, done);
    return {};
  } catch (e) {
    return failed(e);
  }
}

/**
 * Put a conversation on the board's GHL pipeline at a stage (moving its open card there when it has one).
 * Opened from a pipeline card's texts, the contact may have no mirrored thread (never texted in, or only on
 * Instagram), so a GHL contact id goes straight to GHL.
 */
export async function placeInPipeline(rowId: string, stageId: string, board: BoardKey = "buyers"): Promise<Result> {
  const me = await requireHubAdmin();
  try {
    const [b] = await sql`SELECT name, phone, email, tags FROM hub_buyers WHERE id = ${rowId}`;
    const ghlId = ghlContactOf(rowId);
    if (!b && !ghlId) return { error: "Contact not found" };
    const contactId = ghlId ?? (await upsertContact({ name: b.name, phone: b.phone, email: b.email }));
    const name = (b?.name as string | undefined) || contactName(await getContact(contactId).catch(() => ({}) as GhlContact)) || boardOf(board).Noun;
    await placeContact(contactId, name, stageId, board);
    await refreshGhlBuyers([contactId], board).catch(() => {});
    revalidateBoards();
    after(() => notifyMove({ contactId, name, board, stageId, by: me.name }));
    return {};
  } catch (e) {
    return failed(e);
  }
}

/** The GHL contact behind an inbox row, created from the thread if GHL doesn't have them. */
async function contactForRow(rowId: string) {
  const [b] = await sql`SELECT name, phone, email FROM hub_buyers WHERE id = ${rowId}`;
  const ghlId = ghlContactOf(rowId);
  if (!b && !ghlId) return null;
  const contactId = ghlId ?? (await upsertContact({ name: b.name, phone: b.phone, email: b.email }));
  return { contactId, name: (b?.name as string | undefined) || contactName(await getContact(contactId).catch(() => ({}) as GhlContact)) || "" };
}

/** Another board's stages, and where this contact sits on it (stageId "" when they have no card there). */
export async function boardSpot(rowId: string, board: BoardKey): Promise<Result & { stages?: { id: string; name: string }[]; stageId?: string }> {
  await requireHubAdmin();
  try {
    const who = await contactForRow(rowId);
    if (!who) return { error: "Contact not found" };
    const { opp, stages } = await contactSheet(who.contactId, board);
    if (!stages.length) return { error: `No ${boardOf(board).label} pipeline in GHL` };
    return { stages, stageId: opp.id && opp.status === "open" ? opp.stageId : "" };
  } catch (e) {
    return failed(e);
  }
}

/** Move a lead from one board's pipeline to another's, at a stage (lib/hub/ghl-pipeline.ts moveContactToBoard). */
export async function moveToBoard(rowId: string, from: BoardKey, to: BoardKey, stageId: string): Promise<Result> {
  const me = await requireHubAdmin();
  try {
    const who = await contactForRow(rowId);
    if (!who) return { error: "Contact not found" };
    const r = await moveContactToBoard(who.contactId, who.name || boardOf(to).Noun, from, to, stageId);
    if (r.moved) await dropMirrorOpp(r.moved, from);
    if (r.closed) await patchMirrorOpp(r.closed, { status: "abandoned" }, from);
    await setMirrorCard(who.contactId, { id: r.oppId, stageId }, to);
    // Only the new board is re-read: GHL's search lags, and re-reading the old one could bring the card back.
    await refreshGhlBuyers([who.contactId], to).catch(() => {});
    revalidateBoards();
    after(() => notifyMove({ contactId: who.contactId, name: who.name, board: to, fromBoard: from, stageId, by: me.name }));
    return {};
  } catch (e) {
    return failed(e);
  }
}

/**
 * One card and its board's stages, for opening a lead in the lead window from anywhere (Dashboard, List View):
 * by the card's id, or by the contact (their open card, else their latest).
 */
export async function loadLead(board: BoardKey, by: { opp?: string; contact?: string }): Promise<Result & { opp?: Opp; stages?: { id: string; name: string }[] }> {
  await requireHubAdmin();
  try {
    const { pipeline, error } = await loadPipeline(board);
    if (!pipeline) return { error: error ?? "Pipeline not found in GHL" };
    const mine = pipeline.opps.filter((o) => (by.opp ? o.id === by.opp : o.contactId === by.contact));
    const opp = mine.find((o) => o.status === "open") ?? mine[0];
    return opp ? { opp, stages: pipeline.stages } : { error: "This lead's card isn't on the board any more" };
  } catch (e) {
    return failed(e);
  }
}

export async function moveOpportunity(id: string, stageId: string, board: BoardKey = "buyers"): Promise<Result> {
  const me = await requireHubAdmin();
  try {
    await moveOpp(id, stageId);
    await patchMirrorOpp(id, { stageId, status: "open" }, board);
    const contactId = await contactOfOpp(id, board);
    await refreshGhlBuyers([contactId ?? ""], board);
    revalidateBoards();
    after(() => notifyMove({ contactId, board, stageId, by: me.name }));
    return {};
  } catch (e) {
    return failed(e);
  }
}

/** Rename a card in GHL (a seller's property address), and on the board now. */
export async function renameOpportunity(id: string, name: string, board: BoardKey = "buyers"): Promise<Result> {
  await requireHubAdmin();
  const next = name.trim();
  if (!next) return { error: "Enter an address" };
  try {
    await setOppName(id, next);
    await patchMirrorOpp(id, { name: next }, board);
    revalidateBoards();
    return {};
  } catch (e) {
    return failed(e);
  }
}

export async function addOpportunityNote(contactId: string, body: string): Promise<Result & { note?: GhlNote }> {
  await requireHubAdmin();
  if (!body.trim()) return { error: "Empty note" };
  try {
    return { note: await addContactNote(contactId, body.trim()) };
  } catch (e) {
    return failed(e);
  }
}

/** New buyer straight into the GHL Buyers pipeline (contact matched by phone/email, else created). */
export async function addPipelineBuyer(form: FormData): Promise<Result> {
  await requireHubAdmin();
  const name = str(form, "name");
  const phone = str(form, "phone");
  const email = str(form, "email");
  const stageId = str(form, "stageId");
  const board = boardOf(str(form, "board") as BoardKey).key;
  if (!name || (!phone && !email) || !stageId) return { error: "Name, a phone or email, and a stage" };
  try {
    const contactId = await upsertContact({ name, phone, email });
    await setMirrorCard(contactId, { id: await placeContact(contactId, name, stageId, board), stageId }, board);
    await refreshGhlBuyers([contactId], board);
    revalidateBoards();
    return {};
  } catch (e) {
    return failed(e);
  }
}


/** A card's red ! (unreplied text or missed call): cleared until they message or call again. Also read in GHL. */
export async function clearCardAlert(contactId: string): Promise<Result> {
  await requireHubAdmin();
  try {
    await markRead(ghlRowId(contactId), Date.now(), false);
    revalidateBoards();
    return {};
  } catch (e) {
    return failed(e);
  }
}

/** Whether the appointments Google Calendar is connected (the card's Book form says so when it isn't). */
export async function appointmentCalendarConnected(): Promise<boolean> {
  await requireHubAdmin();
  return calendarConnected().catch(() => false);
}

/**
 * Book an appointment from a card, without going to GHL: on the appointments Google Calendar, as a GHL task
 * at that time (so the card's Calendar list shows it) and in the contact's GHL notes.
 */
export async function bookCardAppointment(
  contactId: string,
  name: string,
  at: number,
  mode: "in-person" | "phone",
  note: string,
): Promise<Result & { task?: GhlTask }> {
  const me = await requireHubAdmin();
  if (!Number.isFinite(at)) return { error: "Pick the date and time" };
  const how = mode === "phone" ? "Over the phone" : "In person";
  const title = `Appointment (${how}): ${name || "Contact"}`;
  const when = new Date(at).toLocaleString("en-US", { timeZone: "America/Phoenix", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " AZ";
  try {
    const task = await addGhlTask(contactId, title, at);
    await addContactNote(contactId, [`Appointment booked: ${when} · ${how} (${me.name})`, note.trim()].filter(Boolean).join("\n")).catch(() => {});
    const calendar = await bookAppointment({ start: at, title, description: [`Booked by ${me.name}.`, note.trim()].filter(Boolean).join("\n\n") }).then(
      () => null,
      (e) => (e instanceof Error ? e.message : String(e)),
    );
    return { task, error: calendar ? `Saved as a GHL task, but it isn't on Google Calendar: ${calendar}` : undefined };
  } catch (e) {
    return failed(e);
  }
}

/** Dispo inbox: mark a conversation read (team-wide) up to `at`, or back to unread with null. */
/** `unread` puts the unread badge back, here and in GHL. */
export async function setBuyerRead(buyerId: string, at: number | null, unread = false) {
  await requireHubAdmin();
  await markRead(buyerId, at, unread);
  revalidateBoards();
}

/** Star = VIP: saves the star and adds/removes the "vip" tag on the GHL contact (others matched by phone/email). */
export async function setBuyerStar(buyerId: string, starred: boolean, board: BoardKey = "buyers"): Promise<TagResult & { ghl?: boolean }> {
  await requireHubAdmin();
  await sql`
    INSERT INTO hub_buyer_marks (buyer_id, starred) VALUES (${buyerId}, ${starred})
    ON CONFLICT (buyer_id) DO UPDATE SET starred = EXCLUDED.starred`;
  revalidateBoards();
  if (!ghlConfig()) return { error: "GHL not connected" };
  try {
    let contactId = ghlContactOf(buyerId);
    if (!contactId) {
      const [b] = await sql`SELECT phone, email FROM hub_buyers WHERE id = ${buyerId}`;
      contactId = b ? await findContact(b.phone ?? null, b.email ?? null) : null;
    }
    if (!contactId) return { error: "No GHL contact for this buyer" };
    const tags = starred ? await addTags(contactId, ["vip"]) : await removeTags(contactId, ["vip"]);
    await sql`UPDATE hub_buyers SET tags = ${tags} WHERE id = ${ghlRowId(contactId)}`;
    // VIP lives in the pipeline: a starred buyer's card moves to the VIP Buyers stage.
    if (starred) {
      const stage = await vipStageId(board);
      if (stage) {
        const [row] = await sql`SELECT COALESCE(m.name, b.name) AS name FROM hub_buyers b LEFT JOIN hub_buyer_marks m ON m.buyer_id = b.id WHERE b.id = ${buyerId}`;
        await setMirrorCard(contactId, { id: await placeContact(contactId, (row?.name as string) || boardOf(board).Noun, stage, board), stageId: stage }, board);
      }
    }
    await refreshGhlBuyers([contactId], board);
    return { tags, ghl: buyerId.startsWith("ghl:") };
  } catch (e) {
    return failed(e);
  }
}

/** Override the auto read of a buyer's reply; null goes back to auto. */
/** Rename an inbox contact: GHL contacts are renamed in GHL; anything else keeps the name here. */
export async function renameBuyer(rowId: string, name: string, board: BoardKey = "buyers"): Promise<Result> {
  await requireHubAdmin();
  const clean = name.trim().replace(/\s+/g, " ").slice(0, 80);
  if (!clean) return { error: "Name can't be empty" };
  try {
    const contactId = ghlContactOf(rowId);
    if (contactId) {
      const [firstName, ...rest] = clean.split(" ");
      await updateContact(contactId, { firstName, lastName: rest.join(" ") });
      await sql`UPDATE hub_buyers SET name = ${clean} WHERE id = ${rowId}`;
      await refreshGhlBuyers([contactId], board);
    } else {
      await sql`
        INSERT INTO hub_buyer_marks (buyer_id, name) VALUES (${rowId}, ${clean})
        ON CONFLICT (buyer_id) DO UPDATE SET name = EXCLUDED.name`;
    }
    revalidateBoards();
    return {};
  } catch (e) {
    return failed(e);
  }
}

const day = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

async function ghlBuyer(buyerId: string, to?: (home: string | null, vip: string | null) => string | null, board: BoardKey = "buyers") {
  const b = await buyerRecord(buyerId, board);
  if (!b) throw new Error("Buyer not found");
  const contactId = await ensureGhlContact(b);
  const stages = await homeStage(null, board);
  let card = await cardOf(contactId, board);
  let made = false;
  if (!card) {
    const stageId = to ? to(stages.home, stages.vip) : stages.home;
    if (stageId) {
      card = { id: await placeContact(contactId, b.name, stageId, board), stageId };
      await setMirrorCard(contactId, card, board);
      made = true;
    }
  }
  return { b, contactId, card, stages, made };
}


/** Mark a buyer VIP (or not) from the Buyers page. */
export async function setBuyerVip(buyerId: string, vip: boolean, board: BoardKey = "buyers"): Promise<Result> {
  await requireHubAdmin();
  await sql`
    INSERT INTO hub_buyer_profiles (buyer_id, vip) VALUES (${buyerId}, ${vip})
    ON CONFLICT (buyer_id) DO UPDATE SET vip = EXCLUDED.vip, updated_at = now()`;
  // VIP lives in GHL, same as the pipeline's star: the VIP Buyers stage plus the "vip" tag.
  const res = await (async (): Promise<Result> => {
    if (!ghlConfig()) return {};
    // Un-VIPing someone not in GHL changes nothing there (and doesn't make a card for them).
    if (!vip && !(await buyerRecord(buyerId, board))?.contactId) return {};
    const { b, contactId, card, stages, made } = await ghlBuyer(buyerId, vip ? (_home, vipId) => vipId : () => null, board);
    const to = made ? null : vip ? (card?.stageId === stages.vip ? null : stages.vip) : card?.stageId === stages.vip ? stages.home : null;
    if (to) await setMirrorCard(contactId, { id: await placeContact(contactId, b.name, to, board), stageId: to }, board);
    await (vip ? addTags(contactId, ["vip"]) : removeTags(contactId, ["vip"]));
    await refreshGhlBuyers([contactId], board);
    return {};
  })().catch(failed);
  revalidateBoards();
  return res;
}

export async function addBuyerDeal(buyerId: string, address: string, closedOn: string) {
  await requireHubAdmin();
  if (!buyerId || !address.trim()) return;
  await sql`INSERT INTO hub_buyer_deals (id, buyer_id, address, closed_on) VALUES (${crypto.randomUUID()}, ${buyerId}, ${address.trim()}, ${day(closedOn)})`;
  revalidateBoards();
}

export async function removeBuyerDeal(id: string) {
  await requireHubAdmin();
  await sql`DELETE FROM hub_buyer_deals WHERE id = ${id}`;
  revalidateBoards();
}

/** Re-copy the board's GHL cards and contacts now. */
export async function refreshBuyerList(board: BoardKey = "buyers") {
  await requireHubAdmin();
  await ensureSchema();
  await syncGhlBuyers(200, true, board).catch((e) => console.error("syncGhlBuyers", e));
  revalidateBoards();
}

const AREAS_FIELD = "Buying areas";
const isAreasField = (f: GhlField) => f.name.trim().toLowerCase() === AREAS_FIELD.toLowerCase();
const splitAreas = (v: string | string[]) => (Array.isArray(v) ? v : v.split(/[,;\n]/)).map((x) => x.trim()).filter(Boolean);
/** A contact's buying areas, as written in the GHL field. */
function areasOf(contact: Awaited<ReturnType<typeof getContact>>, fields: GhlField[]) {
  const f = fields.find(isAreasField);
  return f ? splitAreas(fieldValue(contact, f.id)) : [];
}
/** "mesa" → "Mesa", "az" → "AZ", "pinal county" → "Pinal County". */
const areaName = (a: string) => (a.trim().length <= 2 ? a.trim().toUpperCase() : a.trim().toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()));

/** Place names to suggest when adding a buying area: Arizona cities plus names typed before. */
const areaOptions = () => knownCities([]);

/**
 * Add or remove one buying area on a GHL contact: updates the "Buying areas" field and
 * puts the same name on the contact as a tag. Answers with the areas after the change.
 */
export async function setBuyingArea(contactId: string, area: string, on: boolean, board: BoardKey = "buyers"): Promise<TagResult> {
  await requireHubAdmin();
  const name = areaName(area);
  const [tag] = cleanTags([area]);
  if (!contactId || !tag) return { error: "Empty area" };
  try {
    const [contact, fields] = await Promise.all([getContact(contactId), customFields()]);
    const field = fields.find(isAreasField) ?? (await createCustomField(AREAS_FIELD));
    const now = splitAreas(fieldValue(contact, field.id)).filter((a) => a.toLowerCase() !== tag);
    const next = on ? [...now, name] : now;
    await updateContact(contactId, { customFields: [{ id: field.id, field_value: next.join(", ") }] });
    const tags = on ? await addTags(contactId, [tag]) : await removeTags(contactId, [tag]);
    await sql`UPDATE hub_buyers SET tags = ${tags} WHERE id = ${ghlRowId(contactId)}`;
    await refreshGhlBuyers([contactId], board);
    // Remember typed city names so the board can filter by them. Counties and states are told apart by their shape.
    if (on && tag.length > 2 && !tag.endsWith(" county")) {
      const typed = (await kvGet<string[]>("buyer_area_names")) ?? [];
      if (!typed.includes(tag)) await kvSet("buyer_area_names", [...typed, tag]);
    }
    revalidateBoards();
    return { tags: next.map((a) => a.toLowerCase()) };
  } catch (e) {
    return failed(e);
  }
}

const CONTACT_KEYS = ["firstName", "lastName", "phone", "email", "companyName", "city", "state"] as const;

/** Edit one of a GHL contact's basics from the pipeline card. */
export async function saveContactField(contactId: string, key: string, value: string, board: BoardKey = "buyers"): Promise<Result> {
  await requireHubAdmin();
  if (!CONTACT_KEYS.includes(key as (typeof CONTACT_KEYS)[number])) return { error: "Bad field" };
  try {
    await updateContact(contactId, { [key]: value.trim() } as ContactPatch);
    await refreshGhlBuyers([contactId], board);
    revalidateBoards();
    return {};
  } catch (e) {
    return failed(e);
  }
}

/** Edit one of a GHL contact's custom fields from the pipeline card. */
export async function saveCustomField(contactId: string, fieldId: string, value: string | string[], board: BoardKey = "buyers"): Promise<Result> {
  await requireHubAdmin();
  try {
    await updateContact(contactId, { customFields: [{ id: fieldId, field_value: typeof value === "string" ? value.trim() : value }] });
    await refreshGhlBuyers([contactId], board);
    revalidateBoards();
    return {};
  } catch (e) {
    return failed(e);
  }
}

