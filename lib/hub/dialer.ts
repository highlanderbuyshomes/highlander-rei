/**
 * The Highlander Dialer's rules: CSV lists, GHL tag searches ("smart lists"), call outcomes → GHL tags, and
 * the call queue. Pure functions only (no GHL, no database), so the server actions, the client view and the
 * tests share them. Storage and GHL calls live in lib/hub/dialer-store.ts.
 *
 * GHL has no public API for Smart Lists; they fill themselves from saved filters, usually tags. So the dialer
 * loads contacts by the same tags, and tags each contact after a call so GHL's smart lists pick them up.
 */
import type { BoardKey } from "./boards";
import type { Activity } from "./speed-to-lead";

/** Same as ghl.ts cleanTags (GHL stores tags lowercase), kept here so the browser bundle doesn't pull in ghl.ts. */
export const cleanTags = (tags: (string | null | undefined)[]) => [...new Set(tags.map((t) => (t ?? "").trim().toLowerCase()).filter(Boolean))];

// ---------------------------------------------------------------------------------------------------------
// Outcomes

/** One call result button. `skip`: never queue this contact again. `dnd`: also turn on GHL's Do Not Disturb. */
export type Outcome = { id: string; label: string; tag: string; skip: boolean; dnd: boolean };

/** In button order (number keys 1–8). Labels and tags are editable in Settings → Dialer; ids are fixed. */
export const DEFAULT_OUTCOMES: Outcome[] = [
  { id: "hot", label: "Hot", tag: "dialer-hot", skip: false, dnd: false },
  { id: "follow-up", label: "Follow up", tag: "dialer-follow-up", skip: false, dnd: false },
  { id: "appointment", label: "Appointment set", tag: "dialer-appointment", skip: false, dnd: false },
  { id: "not-interested", label: "Not interested", tag: "dialer-not-interested", skip: false, dnd: false },
  { id: "no-answer", label: "No answer", tag: "dialer-no-answer", skip: false, dnd: false },
  { id: "voicemail", label: "Left voicemail", tag: "dialer-voicemail", skip: false, dnd: false },
  { id: "wrong-number", label: "Wrong number", tag: "dialer-wrong-number", skip: true, dnd: false },
  { id: "dnc", label: "Do not call", tag: "dialer-dnc", skip: true, dnd: true },
];

/** kv `dialer_outcome_tags`: { [outcomeId]: { label, tag } } over the defaults. */
export type OutcomeOverrides = Record<string, { label?: string; tag?: string }>;

/** The configured outcomes: defaults with any saved label/tag on top (unknown ids are ignored). */
export function outcomesFrom(saved: OutcomeOverrides | null | undefined): Outcome[] {
  return DEFAULT_OUTCOMES.map((o) => {
    const s = saved?.[o.id];
    const tag = s?.tag && TAG_RE.test(s.tag) ? s.tag : o.tag;
    const label = s?.label?.trim() ? s.label.trim().slice(0, MAX_LABEL) : o.label;
    return { ...o, tag, label };
  });
}

const TAG_RE = /^[a-z0-9][a-z0-9 _\-:&./]{0,49}$/;
const MAX_LABEL = 30;

/** Settings form (`tag:<id>`, `label:<id>`) → overrides to save. Tags must be distinct, 1–50 plain characters. */
export function parseOutcomeTags(get: (key: string) => string | null): { ok: true; value: Outcome[] } | { ok: false; error: string } {
  const out: Outcome[] = [];
  for (const o of DEFAULT_OUTCOMES) {
    const rawTag = get(`tag:${o.id}`);
    const tag = rawTag == null ? o.tag : rawTag.trim().toLowerCase().replace(/\s+/g, " ");
    if (!TAG_RE.test(tag)) return { ok: false, error: `“${o.label}” needs a tag: letters, numbers, spaces, - _ : & . / (50 at most).` };
    const rawLabel = get(`label:${o.id}`)?.trim();
    const label = rawLabel ? rawLabel.slice(0, MAX_LABEL) : o.label;
    out.push({ ...o, tag, label });
  }
  const tags = out.map((o) => o.tag);
  if (new Set(tags).size !== tags.length) return { ok: false, error: "Each outcome needs its own tag." };
  return { ok: true, value: out };
}

export type OutcomePlan = { outcome: Outcome; add: string[]; remove: string[]; dnd: boolean; skip: boolean };

/** What one outcome does in GHL: add its tag, take the other dialer outcome tags off. Null for an unknown id. */
export function outcomePlan(outcomes: Outcome[], id: string): OutcomePlan | null {
  const o = outcomes.find((x) => x.id === id);
  if (!o) return null;
  const remove = [...new Set(outcomes.filter((x) => x.id !== id && x.tag !== o.tag).map((x) => x.tag))];
  return { outcome: o, add: [o.tag], remove, dnd: o.dnd, skip: o.skip };
}

// ---------------------------------------------------------------------------------------------------------
// The queue

/** One person to call, from any source. `key`: "ghl:<contactId>" or "row:<listId>:<index>". */
export type DialContact = {
  key: string;
  contactId: string | null;
  name: string;
  /** +1XXXXXXXXXX, or null when there's no usable number. */
  phone: string | null;
  /** Other numbers to try (uploaded rows with several phone columns). */
  phones?: string[];
  email: string | null;
  address: string | null;
  board: BoardKey | null;
  stage: string | null;
  stageId?: string | null;
  tags: string[];
  lastCalledAt: number | null;
  /** The dialer outcome id of the last call, when it was ours. */
  lastOutcome: string | null;
  /** GHL Do Not Disturb is on. */
  dnd?: boolean;
  /** Uploaded-list row: where it lives. */
  listId?: string;
  row?: number;
};

export type QueueResult = { queue: DialContact[]; noPhone: number; recent: number; blocked: number; dupes: number };

/**
 * Who a session dials: has a phone, not DNC / wrong number (dialer tag, GHL DND or last outcome), not called in
 * the last `skipDays` days, one per phone. Never-called first (in source order), then the longest since a call.
 */
export function buildQueue(contacts: DialContact[], o: { skipDays: number; now: number; outcomes: Outcome[] }): QueueResult {
  const skipTags = new Set(o.outcomes.filter((x) => x.skip).map((x) => x.tag));
  const skipIds = new Set(o.outcomes.filter((x) => x.skip).map((x) => x.id));
  const seen = new Set<string>();
  const out: QueueResult = { queue: [], noPhone: 0, recent: 0, blocked: 0, dupes: 0 };
  for (const c of contacts) {
    if (!c.phone) out.noPhone++;
    else if (c.dnd || (c.lastOutcome && skipIds.has(c.lastOutcome)) || c.tags.some((t) => skipTags.has(t.toLowerCase()))) out.blocked++;
    else if (o.skipDays > 0 && c.lastCalledAt && o.now - c.lastCalledAt < o.skipDays * 86_400_000) out.recent++;
    else if (seen.has(c.phone)) out.dupes++;
    else {
      seen.add(c.phone);
      out.queue.push(c);
    }
  }
  // Stable: never-called keep their order, then oldest call first.
  out.queue = out.queue
    .map((c, i) => ({ c, i }))
    .sort((a, b) => (a.c.lastCalledAt ?? -Infinity) - (b.c.lastCalledAt ?? -Infinity) || a.i - b.i)
    .map((x) => x.c);
  return out;
}

/** Where a resumed session starts: the first contact not handled yet (queue length when every one is). */
export function resumeIndex(queue: Pick<DialContact, "key">[], done: string[]): number {
  const d = new Set(done);
  const i = queue.findIndex((c) => !d.has(c.key));
  return i === -1 ? queue.length : i;
}

/** kv `dialer_positions` key for a source. Pipeline: board + picked stages, so each slice resumes on its own. */
export const sourceKey = {
  pipeline: (board: BoardKey, stageIds: string[]) => `pipeline:${board}:${[...stageIds].sort().join(",") || "all"}`,
  list: (id: string) => `list:${id}`,
  smart: (id: string) => `smart:${id}`,
  tags: (r: TagRule) => `tags:${[r.any.join("|"), r.all.join("|"), r.none.join("|")].join("/")}`.slice(0, 200),
};
export const SOURCE_KEY_RE = /^(pipeline|list|smart|tags):[^\n]{1,200}$/;

// ---------------------------------------------------------------------------------------------------------
// Uploaded lists

/** Rows one uploaded list keeps (the list is one stored value; ~10k rows is a couple of MB). */
export const MAX_LIST_ROWS = 10_000;
/** Phone numbers one row keeps: the first that's valid is called first, the rest are offered in the dialer. */
export const MAX_PHONES = 6;
export const MAX_LISTS = 20;

export type ListRow = { name: string; phone: string; /** Other numbers to try, in column order. */ phones?: string[]; email: string | null; address: string | null; city: string | null; state: string | null; zip: string | null; contactId?: string; dnc?: boolean };
export type ListInfo = { id: string; name: string; createdAt: number; count: number; /** Who's on it: the board its Single Line Dialer session uses. */ board?: BoardKey };

/** Plain RFC 4180 CSV: quoted fields (commas, quotes "", newlines), CRLF or LF, a leading BOM. Blank lines dropped. */
export function parseCsv(text: string): string[][] {
  const s = text.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}

export const COLUMN_FIELDS = ["name", "first", "last", "phone", "email", "address", "city", "state", "zip"] as const;
export type ColumnField = (typeof COLUMN_FIELDS)[number];
export type ColumnMap = Record<ColumnField, number | null>;
export const FIELD_LABELS: Record<ColumnField, string> = {
  name: "Full name",
  first: "First name",
  last: "Last name",
  phone: "Phone",
  email: "Email",
  address: "Address",
  city: "City",
  state: "State",
  zip: "Zip",
};

const ALIASES: Record<ColumnField, string[]> = {
  name: ["name", "fullname", "contactname", "ownername", "owner", "contact"],
  first: ["firstname", "first", "fname", "ownerfirstname", "owner1firstname"],
  last: ["lastname", "last", "lname", "surname", "ownerlastname", "owner1lastname"],
  phone: ["phone", "mobile", "mobilephone", "cell", "cellphone", "phonenumber", "phone1", "mobile1", "primaryphone", "telephone", "tel", "wireless1"],
  email: ["email", "emailaddress", "email1"],
  address: ["address", "address1", "street", "streetaddress", "propertyaddress", "mailingaddress"],
  city: ["city", "propertycity", "mailingcity"],
  state: ["state", "st", "propertystate", "mailingstate"],
  zip: ["zip", "zipcode", "postal", "postalcode", "propertyzip", "mailingzip"],
};

const PHONE_COLUMN = /^(phone|phonenumber|mobile|mobilephone|cell|cellphone|wireless|landline|telephone|tel|primaryphone|homephone|workphone|otherphone|contactphone|ownerphone)\d*$/;

/** Every column that looks like a phone number (Phone 1…Phone 5, Mobile 2, Landline 1…), in file order. */
export function matchPhoneColumns(header: string[]): number[] {
  return header.flatMap((h, i) => (PHONE_COLUMN.test(h.toLowerCase().replace(/[^a-z0-9]/g, "")) ? [i] : []));
}

/** Header row → which column holds each field (case and punctuation ignored; the first match wins). */
export function matchColumns(header: string[]): ColumnMap {
  const norm = header.map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ""));
  const out = {} as ColumnMap;
  for (const f of COLUMN_FIELDS) {
    const i = norm.findIndex((h) => ALIASES[f].includes(h));
    out[f] = i === -1 ? null : i;
  }
  return out;
}

/** A US number as +1XXXXXXXXXX; null when it isn't 10 digits (after a leading 1) with a real area code. */
export function normalizePhone(raw: string | null | undefined): string | null {
  let d = (raw ?? "").replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("1")) d = d.slice(1);
  if (d.length !== 10 || /^[01]/.test(d)) return null;
  return `+1${d}`;
}

const cap = (s: string | undefined, n: number) => {
  const t = (s ?? "").trim().replace(/\s+/g, " ").slice(0, n);
  return t || null;
};

export type ParsedList = { rows: ListRow[]; noPhone: number; dupes: number; truncated: number };

/**
 * CSV rows (header first) → list rows: the first valid US number among the phone column and `morePhones` is
 * the one called, the others ride along; rows with none are dropped; dedupe by that number; cap at MAX_LIST_ROWS.
 */
export function rowsFromCsv(rows: string[][], map: ColumnMap, morePhones: number[] = []): ParsedList {
  const out: ParsedList = { rows: [], noPhone: 0, dupes: 0, truncated: 0 };
  const seen = new Set<string>();
  const at = (r: string[], f: ColumnField) => (map[f] == null ? undefined : r[map[f]!]);
  const phoneCols = [...new Set([map.phone, ...morePhones].filter((i): i is number => i != null))];
  for (const r of rows.slice(1)) {
    const all = [...new Set(phoneCols.map((i) => normalizePhone(r[i])).filter((p): p is string => !!p))].slice(0, MAX_PHONES);
    const [phone, ...phones] = all;
    if (!phone) {
      out.noPhone++;
      continue;
    }
    if (seen.has(phone)) {
      out.dupes++;
      continue;
    }
    if (out.rows.length >= MAX_LIST_ROWS) {
      out.truncated++;
      continue;
    }
    seen.add(phone);
    const name = cap(at(r, "name"), 80) ?? cap([at(r, "first"), at(r, "last")].filter((x) => x?.trim()).join(" "), 80) ?? "";
    const email = cap(at(r, "email"), 120)?.toLowerCase() ?? null;
    out.rows.push({
      name,
      phone,
      ...(phones.length ? { phones } : {}),
      email: email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null,
      address: cap(at(r, "address"), 120),
      city: cap(at(r, "city"), 60),
      state: cap(at(r, "state"), 20)?.toUpperCase() ?? null,
      zip: cap(at(r, "zip"), 10),
    });
  }
  return out;
}

/** Re-check rows a browser sent before saving them (the server never trusts the client's parse). */
export function cleanListRows(rows: unknown): ListRow[] | null {
  if (!Array.isArray(rows) || rows.length > MAX_LIST_ROWS) return null;
  const out: ListRow[] = [];
  const seen = new Set<string>();
  for (const x of rows) {
    if (!x || typeof x !== "object") return null;
    const r = x as Record<string, unknown>;
    const s = (k: string, n: number) => (typeof r[k] === "string" ? cap(r[k] as string, n) : null);
    const phone = normalizePhone(typeof r.phone === "string" ? r.phone : null);
    if (!phone || seen.has(phone)) continue;
    seen.add(phone);
    const email = s("email", 120)?.toLowerCase() ?? null;
    const phones = Array.isArray(r.phones)
      ? [...new Set(r.phones.map((p) => normalizePhone(typeof p === "string" ? p : null)).filter((p): p is string => !!p && p !== phone))].slice(0, MAX_PHONES - 1)
      : [];
    out.push({
      name: s("name", 80) ?? "",
      phone,
      ...(phones.length ? { phones } : {}),
      email: email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null,
      address: s("address", 120),
      city: s("city", 60),
      state: s("state", 20)?.toUpperCase() ?? null,
      zip: s("zip", 10),
    });
  }
  return out;
}

export const rowAddress = (r: Pick<ListRow, "address" | "city" | "state" | "zip">) =>
  [r.address, r.city, [r.state, r.zip].filter(Boolean).join(" ")].filter((x) => x && x.trim()).join(", ") || null;

/** An uploaded row in the queue. */
export const rowContact = (listId: string, r: ListRow, i: number, last?: { at: number; outcome: string } | null): DialContact => ({
  key: `row:${listId}:${i}`,
  contactId: r.contactId ?? null,
  name: r.name || "No name",
  phone: r.phone,
  ...(r.phones?.length ? { phones: r.phones } : {}),
  email: r.email,
  address: rowAddress(r),
  board: null,
  stage: null,
  tags: r.dnc ? ["dialer-dnc"] : [],
  lastCalledAt: last?.at ?? null,
  lastOutcome: r.dnc ? "dnc" : (last?.outcome ?? null),
  listId,
  row: i,
});

/** Tag every uploaded contact carries in GHL. */
export const UPLOAD_TAG = "dialer-upload";

/**
 * POST /contacts/upsert body for an uploaded row: matched by phone/email in GHL, else created. No tags here:
 * on a matched contact GHL's `tags` field replaces every tag it has, so tags go on afterwards with
 * POST /contacts/{id}/tags (see uploadTags).
 */
export function upsertPayload(r: ListRow, locationId: string) {
  const [firstName, ...rest] = r.name.trim().split(/\s+/);
  const body: Record<string, unknown> = {
    locationId,
    firstName: firstName || undefined,
    lastName: rest.join(" ") || undefined,
    phone: r.phone,
    email: r.email || undefined,
    address1: r.address || undefined,
    city: r.city || undefined,
    state: r.state || undefined,
    postalCode: r.zip || undefined,
    source: "Highlander Dialer",
  };
  for (const k of Object.keys(body)) if (body[k] === undefined) delete body[k];
  return body;
}

/** Tags added to an uploaded row's contact with its first outcome. */
export const uploadTags = (outcomeTags: string[]) => cleanTags([UPLOAD_TAG, ...outcomeTags]);

// ---------------------------------------------------------------------------------------------------------
// GHL contacts by tag ("smart lists")

/** Include ANY of `any` and ALL of `all`; leave out anyone with a `none` tag. */
export type TagRule = { any: string[]; all: string[]; none: string[] };
export type SmartList = { id: string; name: string; rule: TagRule };
export const MAX_RULE_TAGS = 20;
export const MAX_SMART_LISTS = 30;
/** Most contacts one tag search loads. */
export const MAX_SEARCH = 1000;

/** A rule from the browser: arrays of clean tags, at least one tag to include, none too long. Null when invalid. */
export function validTagRule(r: unknown): TagRule | null {
  if (!r || typeof r !== "object") return null;
  const x = r as Record<string, unknown>;
  const list = (v: unknown) => (Array.isArray(v) && v.length <= MAX_RULE_TAGS && v.every((t) => typeof t === "string" && t.length <= 100) ? cleanTags(v as string[]) : null);
  const any = list(x.any ?? []);
  const all = list(x.all ?? []);
  const none = list(x.none ?? []);
  if (!any || !all || !none || !any.length && !all.length) return null;
  return { any, all, none };
}

type Filter = { field: string; operator: string; value: string } | { group: "OR" | "AND"; filters: Filter[] };

/**
 * GHL POST /contacts/search `filters` for a rule (top-level filters are ANDed): ANY → one OR group, ALL → one
 * `eq` per tag, NONE → one `not_eq` per tag.
 */
export function tagSearchFilters(rule: TagRule): Filter[] {
  const eq = (op: string) => (t: string) => ({ field: "tags", operator: op, value: t });
  const any = cleanTags(rule.any).map(eq("eq"));
  const out: Filter[] = [];
  if (any.length === 1) out.push(any[0]);
  else if (any.length > 1) out.push({ group: "OR", filters: any });
  out.push(...cleanTags(rule.all).map(eq("eq")), ...cleanTags(rule.none).map(eq("not_eq")));
  return out;
}

export const ruleSummary = (r: TagRule) =>
  [r.any.length ? `any of ${r.any.join(", ")}` : null, r.all.length ? `all of ${r.all.join(", ")}` : null, r.none.length ? `not ${r.none.join(", ")}` : null]
    .filter(Boolean)
    .join(" · ");

// ---------------------------------------------------------------------------------------------------------
// Dashboard activity

/** kv `ghl_activity` after one more outbound call from the dialer (Dashboard touches / last attempt). */
export function bumpActivity(prev: Activity | null | undefined, at: number): Activity {
  if (!prev) return { calls: 1, texts: 0, firstOut: at, lastOut: { at, kind: "call" }, lastIn: null, firstIn: null };
  return {
    ...prev,
    calls: prev.calls + 1,
    firstOut: prev.firstOut == null ? at : Math.min(prev.firstOut, at),
    lastOut: prev.lastOut && prev.lastOut.at > at ? prev.lastOut : { at, kind: "call" },
  };
}
