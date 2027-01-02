/** GoHighLevel API v2 (Highlander's fastlead.io sub-account), Private Integration token. Copied from the THC admin. */
// GHL_API_BASE points local development at a stand-in server; production always uses GHL itself.
const API = (process.env.NODE_ENV !== "production" && process.env.GHL_API_BASE) || "https://services.leadconnectorhq.com";

export function ghlConfig() {
  const token = process.env.GHL_API_TOKEN;
  const locationId = process.env.GHL_LOCATION_ID;
  return token && locationId ? { token, locationId } : null;
}

/** GHL's web app: the fastlead white-label domain when GHL_APP_URL is set, else GHL's own. */
export const ghlAppUrl = () => (process.env.GHL_APP_URL || "https://app.gohighlevel.com").replace(/\/+$/, "");

export function ghlContactUrl(contactId: string) {
  return `${ghlAppUrl()}/v2/location/${process.env.GHL_LOCATION_ID}/contacts/detail/${contactId}`;
}

export function ghlOpportunitiesUrl() {
  return `${ghlAppUrl()}/v2/location/${process.env.GHL_LOCATION_ID}/opportunities/list`;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class GhlError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** One GHL call; retries rate limits. Throws GhlError with GHL's own message on failure. */
export async function ghl<T>(path: string, init: { method?: string; body?: unknown; version?: string; timeoutMs?: number } = {}): Promise<T> {
  const cfg = ghlConfig();
  if (!cfg) throw new GhlError(0, "GHL isn't connected (GHL_API_TOKEN / GHL_LOCATION_ID)");
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${API}${path}`, {
      method: init.method ?? "GET",
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        Version: init.version ?? "2021-07-28",
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
      // Optional per-attempt limit (cold emails); other callers keep waiting as before.
      ...(init.timeoutMs ? { signal: AbortSignal.timeout(init.timeoutMs) } : {}),
    }).catch((e) => {
      if (init.timeoutMs && (e as Error)?.name === "TimeoutError") throw new GhlError(0, `GHL didn't answer within ${Math.round(init.timeoutMs / 1000)}s`);
      throw e;
    });
    if (res.status === 429 && attempt < 3) {
      await sleep(1500 * (attempt + 1));
      continue;
    }
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      let msg = text;
      try {
        const j = JSON.parse(text);
        msg = Array.isArray(j.message) ? j.message.join(", ") : j.message || j.error || text;
      } catch {}
      // A rejected token reads as "Invalid JWT" from GHL; say what to do about it instead.
      if (res.status === 401) throw new GhlError(401, "GHL rejected the token. Replace GHL_API_TOKEN in Vercel with the sub-account's Private Integration token.");
      if (res.status === 403) throw new GhlError(403, `The GHL token isn't allowed to do this: ${String(msg).slice(0, 160)}`);
      throw new GhlError(res.status, `GHL ${res.status}: ${String(msg).slice(0, 200) || path.split("?")[0]}`);
    }
    return (res.status === 204 ? undefined : await res.json()) as T;
  }
}

export type GhlContact = {
  id: string;
  name?: string | null;
  contactName?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  companyName?: string | null;
  email?: string | null;
  phone?: string | null;
  tags?: string[] | null;
  dnd?: boolean | null;
  dndSettings?: { SMS?: { status?: string | null } | null; sms?: { status?: string | null } | null } | null;
  city?: string | null;
  state?: string | null;
  source?: string | null;
  dateAdded?: string | null;
  assignedTo?: string | null;
  customFields?: { id: string; value?: unknown }[] | null;
};

/** Create or match (by phone/email) a contact; returns its id. */
export async function upsertContact(c: { name: string; phone?: string | null; email?: string | null; tags?: string[]; company?: string | null; source?: string; city?: string | null; state?: string | null }) {
  return (await upsertContactResult(c)).id;
}

/** Same as upsertContact, but also says whether GHL created a new contact. */
export async function upsertContactResult(c: Parameters<typeof upsertContact>[0]) {
  const cfg = ghlConfig()!;
  const [firstName, ...rest] = c.name.trim().split(/\s+/);
  const res = await ghl<{ contact: { id: string }; new?: boolean }>("/contacts/upsert", {
    method: "POST",
    body: {
      locationId: cfg?.locationId,
      firstName: firstName || undefined,
      lastName: rest.join(" ") || undefined,
      phone: c.phone || undefined,
      email: c.email || undefined,
      companyName: c.company || undefined,
      tags: c.tags?.length ? c.tags : undefined,
      source: c.source ?? "Highlander Admin",
      city: c.city || undefined,
      state: c.state || undefined,
    },
  });
  return { id: res.contact.id, created: res.new === true };
}

/** Conversations endpoints are documented on the older API version. */
const CONV = "2021-04-15";

/** GHL stores tags lowercase; match that so the two sides never differ by case. */
export const cleanTags = (tags: (string | null | undefined)[]) => [...new Set(tags.map((t) => (t ?? "").trim().toLowerCase()).filter(Boolean))];

export const contactName = (c: GhlContact) => c.contactName || c.name || [c.firstName, c.lastName].filter(Boolean).join(" ") || c.companyName || "";

export async function getContact(contactId: string) {
  return (await ghl<{ contact: GhlContact }>(`/contacts/${contactId}`)).contact;
}

/** Both return the contact's full tag list after the change. */
export async function addTags(contactId: string, tags: string[]) {
  return cleanTags((await ghl<{ tags?: string[] }>(`/contacts/${contactId}/tags`, { method: "POST", body: { tags } })).tags ?? []);
}
export async function removeTags(contactId: string, tags: string[]) {
  return cleanTags((await ghl<{ tags?: string[] }>(`/contacts/${contactId}/tags`, { method: "DELETE", body: { tags } })).tags ?? []);
}

/** Every tag in the sub-account, for the tag picker. */
export async function locationTags() {
  const cfg = ghlConfig();
  if (!cfg) return [];
  return cleanTags(((await ghl<{ tags?: { name: string }[] }>(`/locations/${cfg.locationId}/tags`)).tags ?? []).map((t) => t.name)).sort();
}

export type GhlNote = { id: string; body: string; at: number };
const noteText = (s: string) =>
  s
    .replace(/<br\s*\/?>|<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .trim();

/** Newest first. */
export async function getNotes(contactId: string): Promise<GhlNote[]> {
  const { notes } = await ghl<{ notes?: { id: string; body?: string; dateAdded?: string }[] }>(`/contacts/${contactId}/notes`);
  return (notes ?? [])
    .map((n) => ({ id: n.id, body: noteText(n.body ?? ""), at: new Date(n.dateAdded ?? 0).getTime() }))
    .filter((n) => n.body)
    .sort((a, b) => b.at - a.at);
}

/** Read state in GHL's own inbox: 0 clears the unread badge there, 1 sets it. */
export async function setConversationUnread(conversationId: string, unread: boolean) {
  await ghl(`/conversations/${conversationId}`, { method: "PUT", version: CONV, body: { locationId: ghlConfig()?.locationId, unreadCount: unread ? 1 : 0 } });
}

export async function addContactNote(contactId: string, body: string): Promise<GhlNote> {
  const { note } = await ghl<{ note?: { id: string; dateAdded?: string } }>(`/contacts/${contactId}/notes`, { method: "POST", body: { body } });
  return { id: note?.id ?? crypto.randomUUID(), body, at: note?.dateAdded ? new Date(note.dateAdded).getTime() : Date.now() };
}

/** `at` (epoch ms, in the future): GHL holds the text and sends it then. */
export async function sendSms(contactId: string, message: string, at?: number) {
  return ghl<{ messageId?: string; conversationId?: string }>("/conversations/messages", {
    method: "POST",
    version: CONV,
    body: { type: "SMS", contactId, message, ...(at ? { scheduledTimestamp: Math.floor(at / 1000) } : {}) },
  });
}

/** A text from a specific number of the sub-account (GHL picks its default when fromNumber is empty). */
export async function sendSmsFrom(contactId: string, message: string, fromNumber: string | null) {
  return ghl<{ messageId?: string; conversationId?: string }>("/conversations/messages", {
    method: "POST",
    version: CONV,
    body: { type: "SMS", contactId, message, ...(fromNumber ? { fromNumber } : {}) },
  });
}

/**
 * Record an SMS already sent (or received) outside GHL, without transmitting it.
 * Used after Telnyx sends so GHL's conversation and Highlander's Inbox stay in sync.
 */
export async function logConversationSms(contactId: string, message: string, direction: "inbound" | "outbound", at = Date.now()) {
  return ghl<{ success?: boolean; conversationId?: string; messageId?: string }>("/conversations/messages/inbound", {
    method: "POST",
    version: CONV,
    body: { type: "SMS", contactId, message, direction, date: new Date(at).toISOString() },
  });
}

/** True when GHL has Do Not Disturb on, including the SMS channel specifically. */
export function contactDnd(c: { dnd?: boolean | null; dndSettings?: GhlContact["dndSettings"] }): boolean {
  if (c.dnd) return true;
  const sms = c.dndSettings?.SMS ?? c.dndSettings?.sms;
  return /active|enabled|true/i.test(sms?.status ?? "");
}

/** Turn on GHL's Do Not Disturb for the contact (every channel), so nobody calls or texts them from GHL either. */
export async function setDnd(contactId: string) {
  await ghl(`/contacts/${contactId}`, { method: "PUT", body: { dnd: true } });
}

/** An email from the sub-account's sending domain; the reply lands in the GHL conversation. */
export async function sendEmail(contactId: string, subject: string, html: string, opts: { timeoutMs?: number } = {}) {
  return ghl<{ messageId?: string; conversationId?: string }>("/conversations/messages", {
    method: "POST",
    version: CONV,
    timeoutMs: opts.timeoutMs,
    body: { type: "Email", contactId, subject, html },
  });
}

export type GhlUser = { id: string; name: string };

/** Team members in the sub-account, for assigning contacts. */
export async function locationUsers(): Promise<GhlUser[]> {
  const cfg = ghlConfig();
  if (!cfg) return [];
  const { users } = await ghl<{ users?: { id: string; name?: string; firstName?: string; lastName?: string; email?: string; deleted?: boolean }[] }>(
    `/users/?locationId=${cfg.locationId}`,
  );
  return (users ?? [])
    .filter((u) => !u.deleted)
    .map((u) => ({ id: u.id, name: u.name || [u.firstName, u.lastName].filter(Boolean).join(" ") || u.email || "Unknown" }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The contact's owner in GHL; null clears it. */
export async function setContactOwner(contactId: string, userId: string | null) {
  await ghl(`/contacts/${contactId}`, { method: "PUT", body: { assignedTo: userId } });
}

/** One text in a conversation, in the shape the chat screens draw. */
/** `via`: our number the text went out from (ours) or came in on (theirs), when known. */
export type GhlText = { id: string; body: string; at: number; out: boolean; status: "sending" | "delivered" | "failed" | null; media: string[]; via?: string | null };

/** Our side of a GHL text (the sender when we sent it, the recipient when they did), if GHL says. */
export function ourNumber(m: { direction?: string; from?: unknown; to?: unknown }): string | null {
  const n = m.direction === "inbound" ? m.to : m.from;
  return typeof n === "string" && n.replace(/\D/g, "").length >= 10 ? n : null;
}

/** GHL's many delivery states, reduced to what an iPhone shows under a text. */
export const delivery = (s: string | null | undefined): GhlText["status"] =>
  !s ? null : /fail|undeliver|reject|error/i.test(s) ? "failed" : /deliver|read/i.test(s) ? "delivered" : /pending|queue|sched|sending/i.test(s) ? "sending" : null;

/** A contact's text conversation straight from GHL, oldest first (empty when there is none yet). */
export async function getTexts(contactId: string): Promise<{ conversationId: string | null; texts: GhlText[] }> {
  const qs = new URLSearchParams({ locationId: ghlConfig()!.locationId, contactId, limit: "1" });
  const conversationId = (await ghl<{ conversations?: { id: string }[] }>(`/conversations/search?${qs}`)).conversations?.[0]?.id ?? null;
  if (!conversationId) return { conversationId, texts: [] };
  type Raw = { id: string; direction?: string; messageType?: string; body?: string | null; dateAdded?: string; status?: string | null; attachments?: string[] | null; from?: string; to?: string };
  const data = await ghl<{ messages?: { messages?: Raw[] } }>(`/conversations/${conversationId}/messages?limit=100`);
  const texts = (data.messages?.messages ?? [])
    .filter((m) => /^TYPE_(SMS|WHATSAPP)$/.test(m.messageType ?? "") && m.dateAdded && (m.body?.trim() || m.attachments?.length))
    .map((m) => ({
      id: m.id,
      body: m.body?.trim() ?? "",
      at: new Date(m.dateAdded!).getTime(),
      out: m.direction !== "inbound",
      status: delivery(m.status),
      media: m.attachments ?? [],
      via: ourNumber(m),
    }))
    .sort((a, b) => a.at - b.at);
  return { conversationId, texts };
}

export type GhlTask = { id: string; title: string; due: number | null; done: boolean };

/** A contact's follow-ups: open ones first by due date, then finished ones. */
export async function getTasks(contactId: string): Promise<GhlTask[]> {
  const { tasks } = await ghl<{ tasks?: { id: string; title?: string; dueDate?: string | null; completed?: boolean }[] }>(`/contacts/${contactId}/tasks`);
  return (tasks ?? [])
    .map((t) => ({ id: t.id, title: t.title ?? "Follow up", due: t.dueDate ? new Date(t.dueDate).getTime() : null, done: !!t.completed }))
    .sort((a, b) => Number(a.done) - Number(b.done) || (a.due ?? Infinity) - (b.due ?? Infinity));
}

export async function addTask(contactId: string, title: string, due: number): Promise<GhlTask> {
  const { task } = await ghl<{ task?: { id: string } }>(`/contacts/${contactId}/tasks`, {
    method: "POST",
    body: { title, dueDate: new Date(due).toISOString(), completed: false },
  });
  return { id: task?.id ?? crypto.randomUUID(), title, due, done: false };
}

export async function setTaskDone(contactId: string, taskId: string, done: boolean) {
  await ghl(`/contacts/${contactId}/tasks/${taskId}/completed`, { method: "PUT", body: { completed: done } });
}

export type GhlField = { id: string; name: string; type: string; options: string[] };

/** The sub-account's contact custom fields (the buy box lives in these). */
export async function customFields(): Promise<GhlField[]> {
  const cfg = ghlConfig();
  if (!cfg) return [];
  const { customFields } = await ghl<{ customFields?: { id: string; name: string; model?: string; dataType?: string; picklistOptions?: string[] }[] }>(
    `/locations/${cfg.locationId}/customFields`,
  );
  return (customFields ?? [])
    .filter((f) => !f.model || f.model === "contact")
    .map((f) => ({ id: f.id, name: f.name, type: f.dataType ?? "TEXT", options: (f.picklistOptions ?? []).map(String) }));
}

/** A new text custom field on contacts. */
export async function createCustomField(name: string): Promise<GhlField> {
  const cfg = ghlConfig()!;
  const { customField } = await ghl<{ customField: { id: string } }>(`/locations/${cfg.locationId}/customFields`, {
    method: "POST",
    body: { name, dataType: "TEXT", model: "contact" },
  });
  return { id: customField.id, name, type: "TEXT", options: [] };
}

export type ContactPatch = {
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string;
  companyName?: string;
  city?: string;
  state?: string;
  customFields?: { id: string; field_value: string | string[] }[];
};

export async function updateContact(contactId: string, patch: ContactPatch) {
  await ghl(`/contacts/${contactId}`, { method: "PUT", body: patch });
}

/** One custom field's value on a contact: a list for multi-choice fields, else text. */
export function fieldValue(contact: GhlContact, id: string): string | string[] {
  const v = contact.customFields?.find((f) => f.id === id)?.value;
  if (Array.isArray(v)) return v.map(String);
  return v == null || typeof v === "object" ? "" : String(v).trim();
}
