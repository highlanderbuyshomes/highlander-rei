import "server-only";
import { ghl, ghlConfig } from "./ghl";
import { kvGet } from "./db";
import type { PipelineNames } from "./boards";

export type HubSettings = {
  ghl: { connected: boolean; missing: string[] };
  /** GHL pipeline names, or null when GHL isn't configured / couldn't be read. */
  pipelines: string[] | null;
  pipelinesError: string | null;
  boardPipelines: PipelineNames;
  dealUrl: string;
  origins: string[];
};

/** Names of the env vars still unset (never their values). */
export function missingGhlEnv(): string[] {
  return ["GHL_API_TOKEN", "GHL_LOCATION_ID"].filter((k) => !process.env[k]);
}

export async function loadHubSettings(): Promise<HubSettings> {
  const cfg = ghlConfig();
  const [boardPipelines, dealUrl, origins, pl] = await Promise.all([
    kvGet<PipelineNames>("board_pipelines").catch(() => null),
    kvGet<string>("signup_deal_url").catch(() => null),
    kvGet<string[]>("signup_origins").catch(() => null),
    cfg
      ? ghl<{ pipelines: { name: string }[] }>(`/opportunities/pipelines?locationId=${cfg.locationId}`)
          .then((r) => ({ names: (r.pipelines ?? []).map((p) => p.name).filter(Boolean), error: null as string | null }))
          .catch(() => ({ names: null, error: "Could not read pipelines from GHL." }))
      : Promise.resolve({ names: null, error: null as string | null }),
  ]);
  return {
    ghl: { connected: Boolean(cfg), missing: missingGhlEnv() },
    pipelines: pl.names,
    pipelinesError: pl.error,
    boardPipelines: boardPipelines && typeof boardPipelines === "object" ? boardPipelines : {},
    dealUrl: typeof dealUrl === "string" ? dealUrl : "",
    origins: Array.isArray(origins) ? origins.filter((o): o is string => typeof o === "string") : [],
  };
}
