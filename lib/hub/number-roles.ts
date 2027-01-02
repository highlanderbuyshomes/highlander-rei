/** Who a texting number is for, and what Highlander calls it (Settings → Phone Numbers). Pure: no I/O. */
export const NUMBER_ROLES = ["sellers", "buyers", "investors", "agents", "blast"] as const;
export type NumberRole = (typeof NUMBER_ROLES)[number];
export const ROLE_LABEL: Record<NumberRole, string> = {
  sellers: "Sellers",
  buyers: "Buyers",
  investors: "Investors",
  agents: "Agent outreach",
  blast: "Text blasts",
};

/** `manual`: a GHL number typed in on Settings (GHL's API didn't list it). */
export type NumberSetting = { label: string; role: NumberRole | null; manual?: true };
/** Saved under hub_kv "text_numbers", keyed by numberKey(). */
export type NumberSettings = Record<string, NumberSetting>;

export const MAX_LABEL = 40;

/** Last 10 digits: the same number written +1 (480) 791-2957 or 4807912957 is one key. */
export const numberKey = (n: string) => n.replace(/\D/g, "").slice(-10);

export const isRole = (v: unknown): v is NumberRole => typeof v === "string" && (NUMBER_ROLES as readonly string[]).includes(v);

/** A name for a GHL number from what GHL itself calls it ("Steven's buyer number" → GHL Buyer Number). */
export function suggestSetting(via: "ghl" | "telnyx", sourceName: string | null | undefined): NumberSetting | null {
  if (via !== "ghl" || !sourceName) return null;
  if (/blast/i.test(sourceName)) return { label: "Text Blast Number", role: "blast" };
  if (/buyer/i.test(sourceName)) return { label: "GHL Buyer Number", role: "buyers" };
  if (/seller/i.test(sourceName)) return { label: "GHL Seller Number", role: "sellers" };
  if (/investor/i.test(sourceName)) return { label: "GHL Investor Number", role: "investors" };
  return null;
}

/** Numbers Highlander names itself until Settings says otherwise: the buyers' iMessage line, also on every Facebook deal post. */
export const BUILT_IN_NUMBERS: Record<string, NumberSetting> = { "4809192344": { label: "Buyer iMessage Number", role: "buyers" } };

/** What a number shows as: the saved setting, else the suggestion from GHL's name, else just where it lives. */
export function resolveSetting(via: "ghl" | "telnyx", number: string, saved: NumberSettings | null, sourceName?: string | null): NumberSetting {
  const s = saved?.[numberKey(number)];
  if (s && (s.label || s.role)) return { label: s.label || (via === "ghl" ? "GHL" : "Telnyx"), role: s.role };
  return BUILT_IN_NUMBERS[numberKey(number)] ?? suggestSetting(via, sourceName) ?? { label: via === "ghl" ? "GHL" : "Telnyx", role: null };
}

/** Reads the Settings form (label:<key>, role:<key> for each key); blank rows are dropped unless typed in by hand. */
export function parseNumberSettings(keys: string[], get: (name: string) => string | null, prev: NumberSettings | null = null): NumberSettings {
  const out: NumberSettings = {};
  for (const raw of keys) {
    const key = numberKey(raw);
    if (key.length !== 10) continue;
    const label = (get(`label:${key}`) ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_LABEL);
    const r = get(`role:${key}`);
    const role = isRole(r) ? r : null;
    const manual = prev?.[key]?.manual;
    if (label || role || manual) out[key] = { label, role, ...(manual ? { manual } : {}) };
  }
  return out;
}

/** A number typed in by hand: 10 digits (or 11 starting with 1), else null. */
export function manualNumber(v: string): string | null {
  const d = v.replace(/\D/g, "");
  return d.length === 10 || (d.length === 11 && d.startsWith("1")) ? d.slice(-10) : null;
}

/** The number to start on: the one for this audience, else the last one picked, else the first usable one. */
export function pickDefault<L extends { id: string; role?: NumberRole | null; disabled?: string }>(lines: L[], prefer: NumberRole | null, lastId: string | null): L | null {
  const usable = lines.filter((l) => !l.disabled);
  const last = usable.find((l) => l.id === lastId);
  if (last && (!prefer || last.role === prefer)) return last;
  return usable.find((l) => prefer && l.role === prefer) ?? last ?? usable[0] ?? null;
}
