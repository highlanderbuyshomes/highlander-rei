import type { TextLine } from "@/lib/hub/text-lines";
import { MAX_LABEL, ROLE_LABEL, numberKey } from "@/lib/hub/number-roles";
import RoleMenu from "./RoleMenu";
import TestCalls from "./TestCalls";
import CallRoutingPanel from "./CallRoutingPanel";
import type { CallRouting } from "@/lib/hub/call-routing";
import { phone as fmtNumber } from "@/lib/hub/format";
import { addManualNumber, removeManualNumber, saveMyCell, saveNumberSettings, turnOnTextingAction } from "./number-actions";
import type { NumberSetup } from "@/lib/hub/telnyx-setup";
import { btnPrimary, btnSecondary, card, cardTitle, errBox, field, okBox, pill } from "../_ui/look";

const OK: Record<string, string> = {
  numbers: "Phone numbers saved.",
  cell: "Your cell is saved.",
  added: "Number added.",
  removed: "Number removed.",
  texting: "Texting is on for that number.",
  forward: "Call forwarding saved.",
  voicemail: "Voicemail saved.",
  drop: "Voicemail drop saved.",
  "drop-removed": "Voicemail drop removed.",
};
const ERR: Record<string, string> = {
  numbers: "Couldn't save the phone numbers. Try again.",
  cell: "Enter a 10-digit US cell number.",
  add: "Enter a 10-digit US phone number to add.",
  texting: "Telnyx didn't turn texting on. Try again, or attach the number to the Highlander REI messaging profile in Telnyx.",
  forward: "Each forwarding number needs 10 digits.",
  audio: "Upload an MP3 or WAV recording, 5 MB or smaller (file storage must be set up).",
  drop: "A voicemail drop needs a name and a message or recording.",
  drops: "That's the most voicemail drops you can keep. Remove one first.",
  save: "Couldn't save. Try again.",
};

function Group({ title, hint, lines, setup }: { title: string; hint: string; lines: TextLine[]; setup?: NumberSetup[] | null }) {
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-ink/70">{title}</h3>
        <span className="text-[11px] text-muted">{hint}</span>
      </div>
      {lines.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line px-4 py-4 text-center text-xs text-muted">None yet.</p>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {lines.map((l) => {
            const key = numberKey(l.number);
            const generic = l.label === "GHL" || l.label === "Telnyx";
            return (
              <li key={l.id} className="grid grid-cols-1 gap-2 px-3 py-3 sm:grid-cols-[minmax(170px,1fr)_minmax(0,1.2fr)_minmax(0,0.8fr)] sm:items-center sm:gap-3">
                <input type="hidden" name="key" value={key} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-ink">{fmtNumber(l.number)}</span>
                    {l.role && <span className={pill("navy")}>{ROLE_LABEL[l.role]}</span>}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 truncate text-xs text-muted">
                    {l.manual ? "Added by hand" : l.sourceName ? `In GHL: ${l.sourceName}` : l.via === "ghl" ? "Main GHL number" : "Highlander's Telnyx"}
                    {l.manual && (
                      <button type="submit" formAction={removeManualNumber} name="remove" value={key} className="font-medium text-red-600 hover:underline">
                        Remove
                      </button>
                    )}
                  </div>
                  {l.via === "telnyx" && <LineSetup s={setup?.find((x) => numberKey(x.number) === key)} />}
                </div>
                <input name={`label:${key}`} defaultValue={generic ? "" : l.label} placeholder="Name this number" maxLength={MAX_LABEL} aria-label={`Name for ${fmtNumber(l.number)}`} className={field} />
                <RoleMenu name={`role:${key}`} value={l.role ?? ""} label={`Who ${fmtNumber(l.number)} is for`} />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Calls and texting for one Telnyx number: calls are switched on automatically; texting costs $0.10/month, so it's a click. */
function LineSetup({ s }: { s: NumberSetup | undefined }) {
  if (!s) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
      <span className={pill(s.voice ? "green" : "amber")}>{s.voice ? "Calls on" : "Calls off"}</span>
      {s.texting ? (
        <span className={pill("green")}>Texting on</span>
      ) : (
        <button type="submit" formAction={turnOnTextingAction} name="tid" value={s.id} className="font-medium text-navy hover:underline" title="Puts it on Highlander's messaging profile. Telnyx bills $0.10/month.">
          Turn on texting ($0.10/mo)
        </button>
      )}
    </div>
  );
}

/** Settings → Phone Numbers: your cell, then what Highlander calls each number and who it's for. */
export default function PhoneNumbersPanel({
  lines,
  setup,
  cell,
  ghlProblem,
  routing,
  ok,
  err,
}: {
  routing?: CallRouting | null;
  lines: TextLine[];
  setup: { numbers: NumberSetup[]; added: string[]; moved?: string[] } | null;
  cell: string | null;
  ghlProblem: string | null;
  ok?: string;
  err?: string;
}) {
  const ghl = lines.filter((l) => l.via === "ghl");
  const telnyx = lines.filter((l) => l.via === "telnyx");
  return (
    <div className="flex flex-col gap-4">
      {ok && OK[ok] && <div className={okBox}>{OK[ok]}</div>}
      {err && ERR[err] && <div className={errBox}>{ERR[err]}</div>}
      {setup?.moved && setup.moved.length > 0 && (
        <div className={okBox}>Moved to Highlander: {setup.moved.map((n) => fmtNumber(n)).join(", ")}. Calls and texts to them now reach Highlander, ring or forward to your cell, and send phone alerts.</div>
      )}
      {setup && setup.added.length > 0 && (
        <div className={okBox}>Calls are now on for {setup.added.map((n) => fmtNumber(n)).join(", ")}: put on Highlander&apos;s voice app, so they ring your cell and missed calls are logged.</div>
      )}

      <form action={saveMyCell} className={`${card} flex flex-col gap-3 p-5 sm:p-6`}>
        <div>
          <h2 className={cardTitle}>Your cell</h2>
          {cell && <p className="mt-1 text-xs text-muted">Calls and texts forward to {fmtNumber(cell)}.</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input name="cell" type="tel" defaultValue={cell ? fmtNumber(cell) : ""} placeholder="Your cell number" aria-label="Your cell" className={`${field} max-w-[220px]`} />
          <button type="submit" className={btnPrimary}>
            Save cell
          </button>
        </div>
      </form>

      {routing && <CallRoutingPanel routing={routing} cell={cell} />}

      <p className="text-xs text-muted">
        Phone alerts and which ones you get are under{" "}
        <a href="/admin/settings?tab=notifications" className="font-medium text-ink underline">
          Notifications
        </a>
        .
      </p>

      <form action={saveNumberSettings} className={`${card} flex flex-col gap-5 p-5 sm:p-6`}>
        <div>
          <h2 className={cardTitle}>Calling &amp; texting numbers</h2>
          <p className="mt-1 text-xs text-muted">
            Name each number and pick who it&apos;s for. &quot;Call from&quot; and &quot;Text from&quot; start on the number for that board&apos;s audience.
          </p>
        </div>
        {ghlProblem && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
            <span className="font-semibold">GHL only gave its main number.</span> {ghlProblem} In GHL, open Settings → Private Integrations, edit
            Highlander&apos;s integration and turn on <span className="font-medium">View Phone Numbers</span> (phonenumbers.read). Or add the numbers below.
          </div>
        )}
        <Group title="GHL" hint="Calls open the contact in GHL" lines={ghl} />
        <Group title="Telnyx" hint="Rings your cell to connect" lines={telnyx} setup={setup?.numbers} />
        <div>
          <button type="submit" className={btnPrimary}>
            Save numbers
          </button>
        </div>
      </form>

      <TestCalls numbers={telnyx.map((l) => ({ number: l.number, label: l.label }))} defaultTo={ghl.find((l) => !l.manual && !l.sourceName)?.number ?? ""} />

      <form action={addManualNumber} className={`${card} flex flex-col gap-3 p-5 sm:p-6`}>
        <div>
          <h2 className={cardTitle}>Add a GHL number</h2>
          <p className="mt-1 text-xs text-muted">For a number in GHL that isn&apos;t listed above, like a buyer, seller or text blast line.</p>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(150px,1fr)_minmax(0,1.2fr)_minmax(0,0.8fr)_auto] sm:items-center sm:gap-3">
          <input name="number" type="tel" required placeholder="Phone number" aria-label="Phone number to add" className={field} />
          <input name="label" placeholder="Name, e.g. GHL Buyer Number" maxLength={MAX_LABEL} aria-label="Name for the new number" className={field} />
          <RoleMenu name="role" value="" label="Who the new number is for" />
          <button type="submit" className={btnSecondary}>
            Add
          </button>
        </div>
      </form>
    </div>
  );
}
