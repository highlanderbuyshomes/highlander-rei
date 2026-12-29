/**
 * Where the offer writer keeps its settings: the agent profile and the uploaded blank forms (hub_kv), and the
 * forms' files (Vercel Blob, private when the store allows it).
 */
import { get, put } from "@vercel/blob";
import { kvGet, kvSet } from "@/lib/hub/db";
import { AAR_FORM_ORDER, type AarFormKey } from "./aar-forms";
import { EMPTY_AGENT, type OfferAgent, type TitlePreset } from "./aar-values";
import type { FormFile } from "./aar-render";

export const OFFER_AGENT_KEY = "offer_agent";
export const OFFER_FORMS_KEY = "offer_forms";

export type StoredForm = { url: string; access: "private" | "public"; fileName: string; pages: number; uploadedAt: string };
export type StoredForms = Partial<Record<AarFormKey, StoredForm>>;

export async function loadAgent(): Promise<OfferAgent> {
  const saved = await kvGet<Partial<OfferAgent>>(OFFER_AGENT_KEY).catch(() => null);
  return { ...EMPTY_AGENT, ...(saved ?? {}) };
}

export const saveAgent = (agent: OfferAgent) => kvSet(OFFER_AGENT_KEY, agent);

export const OFFER_TITLE_KEY = "offer_title_companies";

export async function loadTitlePresets(): Promise<TitlePreset[]> {
  const saved = await kvGet<TitlePreset[]>(OFFER_TITLE_KEY).catch(() => null);
  return Array.isArray(saved) ? [...saved].sort((a, b) => a.name.localeCompare(b.name)) : [];
}

export const saveTitlePresets = (list: TitlePreset[]) => kvSet(OFFER_TITLE_KEY, list.slice(0, 50));

/** Adds a title company, or updates the one with the same name. */
export async function upsertTitlePreset(p: Omit<TitlePreset, "id">): Promise<void> {
  const list = await loadTitlePresets();
  const i = list.findIndex((x) => x.name.trim().toLowerCase() === p.name.trim().toLowerCase());
  if (i >= 0) list[i] = { ...list[i], ...p };
  else list.push({ ...p, id: crypto.randomUUID() });
  await saveTitlePresets(list);
}

export async function loadForms(): Promise<StoredForms> {
  return (await kvGet<StoredForms>(OFFER_FORMS_KEY).catch(() => null)) ?? {};
}

/** Saves one blank form's file, private when the Blob store allows it. */
export async function storeForm(form: AarFormKey, file: File, pages: number): Promise<StoredForm> {
  const pathname = `offer-forms/${form}.pdf`;
  let blob: { url: string };
  let access: StoredForm["access"] = "private";
  try {
    blob = await put(pathname, file, { access: "private", addRandomSuffix: true, contentType: "application/pdf" });
  } catch {
    // Older public-only stores: the random suffix keeps the address unguessable.
    access = "public";
    blob = await put(pathname, file, { access: "public", addRandomSuffix: true, contentType: "application/pdf" });
  }
  const stored: StoredForm = { url: blob.url, access, fileName: file.name, pages, uploadedAt: new Date().toISOString() };
  const all = await loadForms();
  await kvSet(OFFER_FORMS_KEY, { ...all, [form]: stored });
  return stored;
}

async function readForm(s: StoredForm): Promise<Uint8Array> {
  if (s.access === "private") {
    const r = await get(s.url, { access: "private" });
    if (!r || r.statusCode !== 200 || !r.stream) throw new Error("Couldn't read an uploaded form.");
    return new Uint8Array(await new Response(r.stream).arrayBuffer());
  }
  const res = await fetch(s.url, { cache: "no-store" });
  if (!res.ok) throw new Error("Couldn't read an uploaded form.");
  return new Uint8Array(await res.arrayBuffer());
}

/** The uploaded blanks for the chosen forms (forms not uploaded yet are left out). */
export async function formFiles(forms: AarFormKey[]): Promise<FormFile[]> {
  const stored = await loadForms();
  const picked = AAR_FORM_ORDER.filter((k) => forms.includes(k) && stored[k]);
  return Promise.all(picked.map(async (form) => ({ form, bytes: await readForm(stored[form]!) })));
}
