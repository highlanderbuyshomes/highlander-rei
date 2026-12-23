import { BOARDS } from "@/lib/hub/boards";
import type { HubSettings } from "@/lib/hub/settings";
import { MAX_ORIGINS } from "@/lib/hub/settings-validate";
import { saveBoardPipelines, saveSignupDealUrl, saveSignupOrigins } from "./hub-actions";
import { btnPrimary, card as baseCard, cardTitle, field as baseField, fieldLabel, okBox, errBox, pill } from "../_ui/look";

const card = `${baseCard} p-5 sm:p-6`;
const label = fieldLabel;
const field = baseField;
const btn = btnPrimary;
const h = cardTitle;

export default function HubSettingsPanel({ s, ok, err }: { s: HubSettings; ok?: string; err?: string }) {
  const msg: Record<string, string> = {
    pipelines: "Board pipelines saved.",
    dealurl: "Signup deal URL saved.",
    origins: "Allowed origins saved.",
  };
  const errs: Record<string, string> = {
    dealurl: "Deal URL must be a full http:// or https:// link, or empty.",
    origins: `Each line must be an http(s) origin, ${MAX_ORIGINS} at most.`,
  };
  return (
    <div className="flex flex-col gap-4">
      {ok && msg[ok] && <div className={okBox}>{msg[ok]}</div>}
      {err && (
        <div className={errBox}>{errs[err] ?? "Something went wrong."}</div>
      )}

      <div className={card}>
        <div className="mb-1 flex items-center justify-between gap-3">
          <h2 className={h}>GHL connection</h2>
          <span
            className={pill(s.ghl.connected ? "green" : "amber")}
          >
            {s.ghl.connected ? "Connected" : "Not connected"}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-muted">
          {s.ghl.connected ? (
            <>
              Reading the pipelines, inbox and contacts through <code>GHL_API_TOKEN</code> and <code>GHL_LOCATION_ID</code>. Set in Vercel, not here.
            </>
          ) : (
            <>
              Missing{" "}
              {s.ghl.missing.map((m, i) => (
                <span key={m}>
                  {i > 0 && " and "}
                  <code>{m}</code>
                </span>
              ))}
              . Add {s.ghl.missing.length > 1 ? "them" : "it"} in Vercel environment variables and redeploy.
            </>
          )}
        </p>
      </div>

      <form action={saveBoardPipelines} className={`${card} flex flex-col gap-4`}>
        <h2 className={h}>Board pipelines</h2>
        <p className="-mt-2 text-xs leading-relaxed text-muted">
          Which GHL pipeline each board reads. Leave a board blank to use its default name.
        </p>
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
                  <select id={`bp-${b.key}`} name={b.key} defaultValue={cur} className={field}>
                    <option value="">Default ({b.ghlPipeline})</option>
                    {cur && !list.includes(cur) && <option value={cur}>{cur} (not found in GHL)</option>}
                    {list.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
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

      <form action={saveSignupDealUrl} className={`${card} flex flex-col gap-4`}>
        <h2 className={h}>Signup deal URL</h2>
        <p className="-mt-2 text-xs leading-relaxed text-muted">The link a website visitor gets after signing up. Leave empty to send none.</p>
        <div>
          <label className={label} htmlFor="dealUrl">
            Deal link
          </label>
          <input id="dealUrl" name="dealUrl" type="url" defaultValue={s.dealUrl} placeholder="https://" className={field} />
        </div>
        <button type="submit" className={`${btn} self-start`}>
          Save deal URL
        </button>
      </form>

      <form action={saveSignupOrigins} className={`${card} flex flex-col gap-4`}>
        <h2 className={h}>Allowed signup origins</h2>
        <p className="-mt-2 text-xs leading-relaxed text-muted">
          Websites allowed to post signups to this portal, one per line (up to {MAX_ORIGINS}). Paths are dropped; only http and https count.
        </p>
        <div>
          <label className={label} htmlFor="origins">
            Origins
          </label>
          <textarea id="origins" name="origins" rows={5} defaultValue={s.origins.join("\n")} placeholder="https://example.com" className={`${field} font-mono`} />
        </div>
        <button type="submit" className={`${btn} self-start`}>
          Save origins
        </button>
      </form>
    </div>
  );
}
