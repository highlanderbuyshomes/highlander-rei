import { BOARDS } from "@/lib/hub/boards";
import type { HubSettings } from "@/lib/hub/settings";
import { saveBoardPipelines } from "./hub-actions";
import PipelineMenu from "./PipelineMenu";
import { btnPrimary, card as baseCard, field as baseField, fieldLabel, okBox, errBox, pill } from "../_ui/look";
import { CardHead } from "./SettingsIcon";

const card = `${baseCard} p-5 sm:p-6`;
const label = fieldLabel;
const field = baseField;
const btn = btnPrimary;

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

      <form action={saveBoardPipelines} className={`${card} flex flex-col gap-4`}>
        <CardHead icon="board" title="Board pipelines">
          <span className={pill(s.ghl.connected ? "green" : "amber")}>{s.ghl.connected ? "GHL connected" : "GHL not connected"}</span>
        </CardHead>
        {!s.ghl.connected && (
          <div className="rounded-lg border border-gold/40 bg-gold-soft px-3.5 py-3 text-xs text-ink">
            Missing {s.ghl.missing.map((m, i) => (
              <span key={m}>
                {i > 0 && " and "}
                <code>{m}</code>
              </span>
            ))}
            . Type pipeline names below.
          </div>
        )}
        {s.ghl.connected && s.pipelinesError && <div className="rounded-lg border border-gold/40 bg-gold-soft px-3.5 py-3 text-xs text-ink">{s.pipelinesError}</div>}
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
        <div className="flex justify-end">
          <button type="submit" className={btn}>
            Save
          </button>
        </div>
      </form>

    </div>
  );
}
