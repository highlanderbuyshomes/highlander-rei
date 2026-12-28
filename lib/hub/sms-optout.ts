import { kvGet, kvSet } from "./db";

/** Phone digits (last 10) → when they replied STOP. */
const OPTOUT_KEY = "sms_optouts";

// The carrier keywords (CTIA): the whole text, any case, trailing punctuation ignored.
const STOP_WORDS = new Set(["stop", "stopall", "unsubscribe", "cancel", "end", "quit", "optout", "opt out", "revoke"]);
const START_WORDS = new Set(["start", "unstop", "yes start", "subscribe"]);

function keyword(text: string): string {
  return text.trim().toLowerCase().replace(/[.!\s]+$/, "").replace(/\s+/g, " ");
}

export function isStopText(text: string): boolean {
  return STOP_WORDS.has(keyword(text));
}

export function isStartText(text: string): boolean {
  return START_WORDS.has(keyword(text));
}

function phoneKey(phone: string): string {
  return phone.replace(/\D/g, "").slice(-10);
}

async function load(): Promise<Record<string, string>> {
  return (await kvGet<Record<string, string>>(OPTOUT_KEY)) ?? {};
}

export async function optOut(phone: string): Promise<void> {
  const all = await load();
  all[phoneKey(phone)] = new Date().toISOString();
  await kvSet(OPTOUT_KEY, all);
}

export async function optIn(phone: string): Promise<void> {
  const all = await load();
  if (!(phoneKey(phone) in all)) return;
  delete all[phoneKey(phone)];
  await kvSet(OPTOUT_KEY, all);
}

export async function isOptedOut(phone: string): Promise<boolean> {
  return phoneKey(phone) in (await load());
}
