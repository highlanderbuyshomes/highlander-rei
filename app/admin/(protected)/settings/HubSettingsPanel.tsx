import { BOARDS } from "@/lib/hub/boards";
import type { HubSettings } from "@/lib/hub/settings";
import { saveBoardPipelines } from "./hub-actions";
import PipelineMenu from "./PipelineMenu";
import { btnPrimary, card as baseCard, cardTitle, field as baseField, fieldLabel, okBox, errBox, pill } from "../_ui/look";

const card = `${baseCard} p-5 sm:p-6`;
const label = fieldLabel;
const field = baseField;
const btn = btnPrimary;
const h = cardTitle;

export default function HubSettingsPanel({ s, ok, err }: { s: HubSettings; ok?: string; err?: string }) {
  const msg: Record<string, string> = {
    pipelines: "Board pipelines saved.",
  };
  const errs: Record<string, string> = {};
  return (
    <div className="flex flex-col gap-4">
      {ok && msg[ok] && <div className={okBox}>{msg[ok]}</div>}
      {err && (
        <div className={errBox}>{errs[err] ?? "Something went wrong."}</div>
      )}

      <div className={card}>
        <div className="flex items-center justify-between gap-3">
          <h2 className={h}>GHL connection</h2>
          <span
            className={pill(s.ghl.connected ? "green" : "amber")}
          >
            {s.ghl.connected ? "Connected" : "Not connected"}
          </span>
        </div>
        {!s.ghl.connected && (
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Missing{" "}
              {s.ghl.missing.map((m, i) => (
                <span key={m}>
                  {i > 0 && " and "}
                  <code>{m}</code>
                </span>
              ))}
              . Add {s.ghl.missing.length > 1 ? "them" : "it"} in Vercel environment variables and redeploy.
        </p>
        )}
      </div>

      <form action={saveBoardPipelines} className={`${card} flex flex-col gap-4`}>
        <h2 className={h}>Board pipelines</h2>
        {!s.ghl.connected && (
          <div className="rounded-lg border border-gold/40 bg-gold-soft px-3.5 py-3 text-xs text-ink">
            GHL isn&apos;t connected, so pipeline names can&apos;t be listed. Type the exact pipeline name instead.
          </div>
        )}
        {s.ghl.connected && s.pipelinesError && (
          <div className="rounded-lg border border-gold/40 bg-gold-soft px-3.5 py-3 text-xs text-ink">{s.pipelinesError} Type the name instead.</div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {BOARDS.map((b) => {
            const cur = s.boardPipelines[b.key] ?? "";
            const list = s.pipelines;
            return (
              <div key={b.key}>
                <label className={label} htmlFor={`bp-${b.key}`}>
                  {b.label}
                </label>
                {list ? (
                  <PipelineMenu name={b.key} value={cur} fallback={b.ghlPipeline} pipelines={list} label={`${b.label} pipeline`} />
                ) : (
                  <input id={`bp-${b.key}`} name={b.key} type="text" defaultValue={cur} placeholder={b.ghlPipeline} maxLength={120} className={field} />
                )}
              </div>
            );
          })}
        </div>
        <button type="submit" className={`${btn} self-start`}>
          Save pipelines
        </button>
      </form>

    </div>
  );
}
