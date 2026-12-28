// Grok writing for Highlander through xAI's API (console.x.ai → API Keys → XAI_API_KEY in Vercel).
// XAI_MODEL picks the model; without it Highlander uses the newest Grok text model the key can see.

const API = "https://api.x.ai/v1";
let picked: string | null = null;

export const xaiReady = () => !!process.env.XAI_API_KEY;

async function newestModel(key: string): Promise<string | null> {
  const r = await fetch(`${API}/models`, { headers: { Authorization: `Bearer ${key}` }, cache: "no-store" }).catch(() => null);
  if (!r?.ok) return null;
  const { data } = (await r.json().catch(() => ({ data: [] }))) as { data?: { id: string; created?: number }[] };
  const text = (data ?? []).filter((m) => /^grok/i.test(m.id) && !/image|imagine|vision|video|embed|code/i.test(m.id));
  text.sort((a, b) => (b.created ?? 0) - (a.created ?? 0) || b.id.localeCompare(a.id, undefined, { numeric: true }));
  return text[0]?.id ?? null;
}

async function complete(key: string, model: string, system: string, user: string, maxTokens: number) {
  return fetch(`${API}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, max_tokens: maxTokens, temperature: 0.7, messages: [{ role: "system", content: system }, { role: "user", content: user }] }),
    cache: "no-store",
    signal: AbortSignal.timeout(45_000),
  });
}

/** Grok's answer as plain text. Throws a short, readable error. */
export async function grokWrite(system: string, user: string, maxTokens = 700): Promise<string> {
  const key = process.env.XAI_API_KEY;
  if (!key) throw new Error("Add XAI_API_KEY to Highlander's Vercel settings to have Grok write.");
  let model = process.env.XAI_MODEL || picked || (await newestModel(key));
  if (!model) throw new Error("xAI didn't list any Grok models for this key.");
  let r = await complete(key, model, system, user, maxTokens);
  // A retired model name: find the current one and try once more.
  if ((r.status === 404 || r.status === 400) && !process.env.XAI_MODEL) {
    const next = await newestModel(key);
    if (next && next !== model) {
      model = next;
      r = await complete(key, model, system, user, maxTokens);
    }
  }
  if (r.status === 401 || r.status === 403) throw new Error("xAI turned the key down. Check XAI_API_KEY.");
  if (!r.ok) throw new Error(`Grok didn't answer (xAI ${r.status}).`);
  picked = model;
  const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
  const out = (j.choices?.[0]?.message?.content ?? "").trim();
  if (!out) throw new Error("Grok sent back nothing.");
  return out.replace(/^```\w*\n?|\n?```$/g, "").trim();
}
