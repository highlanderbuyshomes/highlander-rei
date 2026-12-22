import { BOARDS, type PipelineNames } from "./boards";

/** Pure validators for the hub Settings forms (no server-only imports: unit-tested directly). */
export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

export const MAX_ORIGINS = 20;
const MAX_PIPELINE_NAME = 120;

const httpUrl = (s: string): URL | null => {
  try {
    const u = new URL(s);
    return (u.protocol === "http:" || u.protocol === "https:") && u.hostname ? u : null;
  } catch {
    return null;
  }
};

/** kv `signup_deal_url`: an absolute http(s) URL, or "" (unset). */
export function parseDealUrl(raw: string): Parsed<string> {
  const s = raw.trim();
  if (!s) return { ok: true, value: "" };
  const u = httpUrl(s);
  return u ? { ok: true, value: s } : { ok: false, error: "Deal URL must be a full http:// or https:// link." };
}

/** kv `signup_origins`: one per line, each reduced to scheme + host + port; http(s) only, deduped, max 20. */
export function parseOrigins(raw: string): Parsed<string[]> {
  const out: string[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const s = line.trim();
    if (!s) continue;
    const u = httpUrl(s);
    if (!u) return { ok: false, error: `Not a valid http(s) origin: ${s.slice(0, 80)}` };
    if (!out.includes(u.origin)) out.push(u.origin);
  }
  if (out.length > MAX_ORIGINS) return { ok: false, error: `At most ${MAX_ORIGINS} origins.` };
  return { ok: true, value: out };
}

/** kv `board_pipelines`: { boardKey: pipelineName } for boards with a non-blank name; blank = use the default. */
export function parseBoardPipelines(get: (boardKey: string) => string | null | undefined): PipelineNames {
  const out: PipelineNames = {};
  for (const b of BOARDS) {
    const name = (get(b.key) ?? "").trim().replace(/\s+/g, " ").slice(0, MAX_PIPELINE_NAME);
    if (name) out[b.key] = name;
  }
  return out;
}
