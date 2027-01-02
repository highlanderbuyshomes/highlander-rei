"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireHubAdmin } from "@/lib/hub/auth";
import { MAX_DROPS } from "@/lib/hub/call-routing";
import { loadRouting, saveRouting } from "@/lib/hub/call-routing-store";
import { storeGreeting } from "@/lib/hub/voicemail-store";

// Settings → Phone Numbers → Calls & voicemail: the forwarding order, the voicemail greeting and voicemail drops.

const BACK = "/admin/settings?tab=numbers";
const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};
const file = (f: FormData, k: string) => {
  const v = f.get(k);
  return v instanceof File && v.size > 0 ? v : null;
};
const done = (ok: string) => {
  revalidatePath("/admin/settings");
  redirect(`${BACK}&success=${ok}`);
};
const fail = (err: string) => redirect(`${BACK}&error=${err}`);

/** The numbers rung after your cell, in the order posted, and how long each rings. */
export async function saveForwarding(formData: FormData) {
  await requireHubAdmin();
  const r = await loadRouting();
  const forward = formData.getAll("forward").filter((v): v is string => typeof v === "string" && v.trim() !== "");
  const bad = forward.some((n) => n.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "").length !== 10);
  if (bad) return fail("forward");
  try {
    await saveRouting({ ...r, forward, ringSecs: Number(str(formData, "ringSecs")) || r.ringSecs });
  } catch {
    return fail("save");
  }
  done("forward");
}

/** Voicemail on or off, the greeting read aloud, and an uploaded recording that plays instead. */
export async function saveVoicemail(formData: FormData) {
  await requireHubAdmin();
  const r = await loadRouting();
  let audioUrl = formData.get("removeAudio") ? null : r.voicemail.audioUrl;
  const upload = file(formData, "audio");
  if (upload) {
    try {
      audioUrl = await storeGreeting(upload, "greeting");
    } catch {
      return fail("audio");
    }
  }
  try {
    await saveRouting({ ...r, voicemail: { on: formData.get("on") === "on", greeting: str(formData, "greeting"), audioUrl } });
  } catch {
    return fail("save");
  }
  done("voicemail");
}

/** Add or change a voicemail drop: a name, and a recording or the words read aloud. */
export async function saveDrop(formData: FormData) {
  await requireHubAdmin();
  const r = await loadRouting();
  const id = str(formData, "id") || crypto.randomUUID().slice(0, 8);
  const prev = r.drops.find((d) => d.id === id);
  if (!prev && r.drops.length >= MAX_DROPS) return fail("drops");
  const name = str(formData, "name").trim();
  const text = str(formData, "text").trim();
  let audioUrl = formData.get("removeAudio") ? null : (prev?.audioUrl ?? null);
  const upload = file(formData, "audio");
  if (upload) {
    try {
      audioUrl = await storeGreeting(upload, `drop-${id}`);
    } catch {
      return fail("audio");
    }
  }
  if (!name || (!text && !audioUrl)) return fail("drop");
  const drop = { id, name, text, audioUrl };
  try {
    await saveRouting({ ...r, drops: prev ? r.drops.map((d) => (d.id === id ? drop : d)) : [...r.drops, drop] });
  } catch {
    return fail("save");
  }
  done("drop");
}

export async function deleteDrop(formData: FormData) {
  await requireHubAdmin();
  const r = await loadRouting();
  const id = str(formData, "id");
  try {
    await saveRouting({ ...r, drops: r.drops.filter((d) => d.id !== id) });
  } catch {
    return fail("save");
  }
  done("drop-removed");
}
