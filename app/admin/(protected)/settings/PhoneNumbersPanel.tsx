import type { TextLine } from "@/lib/hub/text-lines";
import { MAX_LABEL, NUMBER_ROLES, ROLE_LABEL, numberKey } from "@/lib/hub/number-roles";
import { phone as fmtNumber } from "@/lib/hub/format";
import { saveMyCell, saveNumberSettings } from "./number-actions";
import { btnPrimary, card, cardTitle, errBox, field, okBox, th } from "../_ui/look";

/** Settings → Phone Numbers: what Highlander calls each texting number and who it's for. */
export default function PhoneNumbersPanel({ lines, cell, ok, err }: { lines: TextLine[]; cell: string | null; ok?: string; err?: string }) {
  return (
    <div className="flex flex-col gap-4">
      {ok === "numbers" && <div className={okBox}>Phone numbers saved.</div>}
      {err === "numbers" && <div className={errBox}>Couldn&apos;t save the phone numbers. Try again.</div>}
      {ok === "cell" && <div className={okBox}>Your cell is saved.</div>}
      {err === "cell" && <div className={errBox}>Enter a 10-digit US cell number.</div>}
      <form action={saveMyCell} className={`${card} flex flex-col gap-3 p-5 sm:p-6`}>
        <div>
          <h2 className={cardTitle}>Your cell</h2>
          <p className="mt-1 text-xs text-muted">Calls from a Telnyx number ring this phone once the contact answers, then connect you.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input name="cell" type="tel" defaultValue={cell ? fmtNumber(cell) : ""} placeholder="(602) 555-0100" aria-label="Your cell" className={`${field} max-w-[220px]`} />
          <button type="submit" className={btnPrimary}>
            Save cell
          </button>
        </div>
      </form>
      <form action={saveNumberSettings} className={`${card} flex flex-col gap-4 p-5 sm:p-6`}>
        <div>
          <h2 className={cardTitle}>Texting numbers</h2>
          <p className="mt-1 text-xs text-muted">
            Name each number and pick who it&apos;s for. &quot;Text from&quot; menus show these names and start on the number for their audience.
          </p>
        </div>
        {lines.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
            No numbers found. Check GHL and the Telnyx key in Highlander&apos;s Vercel settings.
          </p>
        ) : (
          <div className="overflow-hidden rounded-lg border border-line">
            <div className={`grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)] gap-3 border-b border-line bg-canvas/60 px-3 py-2 ${th}`}>
              <span>Number</span>
              <span>Name in Highlander</span>
              <span>For</span>
            </div>
            <ul className="divide-y divide-line">
              {lines.map((l) => {
                const key = numberKey(l.number);
                return (
                  <li key={l.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)] items-center gap-3 px-3 py-2">
                    <input type="hidden" name="key" value={key} />
                    <div className="min-w-0">
                      <div className="text-sm font-medium tabular-nums text-ink">{fmtNumber(l.number)}</div>
                      <div className="truncate text-xs text-muted">
                        {l.via === "ghl" ? "GHL" : "Telnyx"}
                        {l.sourceName ? ` · ${l.sourceName}` : ""}
                      </div>
                    </div>
                    <input name={`label:${key}`} defaultValue={l.label === "GHL" || l.label === "Telnyx" ? "" : l.label} placeholder={l.via === "ghl" ? "GHL Seller Number" : "Telnyx Seller Number"} maxLength={MAX_LABEL} aria-label={`Name for ${fmtNumber(l.number)}`} className={field} />
                    <select name={`role:${key}`} defaultValue={l.role ?? ""} aria-label={`Who ${fmtNumber(l.number)} is for`} className={field}>
                      <option value="">Anyone</option>
                      {NUMBER_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABEL[r]}
                        </option>
                      ))}
                    </select>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {lines.length > 0 && (
          <div>
            <button type="submit" className={btnPrimary}>
              Save phone numbers
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
