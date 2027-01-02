import type { Outcome } from "@/lib/hub/dialer";
import { saveOutcomeTags } from "../dialer/actions";
import { btnPrimary, card, errBox, field, okBox, th } from "../_ui/look";
import { CardHead } from "./SettingsIcon";

/** Settings → Dialer: each call outcome's button label and the GHL tag it puts on the contact. */
export default function DialerOutcomesPanel({ outcomes, ok, err }: { outcomes: Outcome[]; ok?: string; err?: string }) {
  return (
    <div className="flex flex-col gap-4">
      {ok === "dialer" && <div className={okBox}>Dialer outcome tags saved.</div>}
      {err === "dialer" && <div className={errBox}>Each outcome needs its own tag: letters, numbers, spaces, - _ : &amp; . / (50 characters at most).</div>}
      <form action={saveOutcomeTags} className={`${card} flex flex-col gap-4 p-5 sm:p-6`}>
        <CardHead icon="tag" title="Call outcomes" />
        <div className="overflow-hidden rounded-lg border border-line">
          <div className={`grid grid-cols-[24px_minmax(0,1fr)_minmax(0,1fr)] gap-3 border-b border-line bg-canvas/60 px-3 py-2 ${th}`}>
            <span>Key</span>
            <span>Button</span>
            <span>GHL tag</span>
          </div>
          <ul className="divide-y divide-line">
            {outcomes.map((o, i) => (
              <li key={o.id} className="grid grid-cols-[24px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-3 px-3 py-2">
                <span className="text-xs tabular-nums text-muted">{i + 1}</span>
                <input name={`label:${o.id}`} defaultValue={o.label} maxLength={30} aria-label={`${o.label} button label`} className={field} />
                <input
                  name={`tag:${o.id}`}
                  defaultValue={o.tag}
                  maxLength={50}
                  required
                  aria-label={`${o.label} GHL tag`}
                  className={`${field} font-mono text-[13px]`}
                />
              </li>
            ))}
          </ul>
        </div>
        <div className="flex justify-end">
          <button type="submit" className={btnPrimary}>
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
