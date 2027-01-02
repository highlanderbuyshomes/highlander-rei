import type { TextLine } from "@/lib/hub/text-lines";
import { MAX_LABEL, numberKey } from "@/lib/hub/number-roles";
import { CardHead, Icon, rowBtn } from "./SettingsIcon";
import RoleMenu from "./RoleMenu";
import TestCalls from "./TestCalls";
import CallRoutingPanel from "./CallRoutingPanel";
import type { CallRouting } from "@/lib/hub/call-routing";
import { phone as fmtNumber } from "@/lib/hub/format";
import { addManualNumber, removeManualNumber, saveMyCell, saveNumberSettings, turnOnTextingAction } from "./number-actions";
import type { NumberSetup } from "@/lib/hub/telnyx-setup";
import { btnPrimary, btnSecondary, card, errBox, field, okBox } from "../_ui/look";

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

function Group({ title, lines, setup }: { title: string; lines: TextLine[]; setup?: NumberSetup[] | null }) {
  return (
    <section>
      <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">{title}</h3>
      {lines.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line px-4 py-4 text-center text-sm text-muted">None yet</p>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {lines.map((l) => {
            const key = numberKey(l.number);
            const generic = l.label === "GHL" || l.label === "Telnyx";
            return (
              <li key={l.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,0.9fr)] sm:gap-3">
                <input type="hidden" name="key" value={key} />
                <div className="flex min-w-0 items-center gap-2">
                  <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-ink">{fmtNumber(l.number)}</span>
                  {l.via === "telnyx" && <LineSetup s={setup?.find((x) => numberKey(x.number) === key)} className="hidden sm:flex" />}
                  {l.manual && (
                    <button type="submit" formAction={removeManualNumber} name="remove" value={key} className={`${rowBtn} hover:!bg-red-50 hover:!text-red-600`} aria-label={`Remove ${fmtNumber(l.number)}`} title="Remove">
                      <Icon name="trash" />
                    </button>
                  )}
                </div>
                <div className="relative col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
                  <input name={`label:${key}`} defaultValue={generic ? "" : l.label} placeholder="Name" maxLength={MAX_LABEL} aria-label={`Name for ${fmtNumber(l.number)}`} className={`${field} ${l.via === "telnyx" ? "pr-16 sm:pr-3" : ""}`} />
                  {l.via === "telnyx" && <LineSetup s={setup?.find((x) => numberKey(x.number) === key)} className="absolute inset-y-0 right-2 flex sm:hidden" />}
                </div>
                <div className="col-start-2 row-start-1 min-w-[132px] sm:col-start-auto sm:row-start-auto sm:w-auto">
                  <RoleMenu name={`role:${key}`} value={l.role ?? ""} label={`Who ${fmtNumber(l.number)} is for`} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const onDot = "grid h-6 w-6 place-items-center rounded-md";
/** Calls and texting for one Telnyx number, as two small icons; texting costs $0.10/month, so it's a click. */
function LineSetup({ s, className = "" }: { s: NumberSetup | undefined; className?: string }) {
  if (!s) return null;
  return (
    <span className={`shrink-0 items-center gap-1 ${className}`}>
      <span className={`${onDot} ${s.voice ? "bg-teal-500/10 text-teal-700" : "bg-amber-500/10 text-amber-700"}`} title={s.voice ? "Calls on" : "Calls off"} aria-label={s.voice ? "Calls on" : "Calls off"} role="img">
        <Icon name="phone" className="h-3.5 w-3.5" />
      </span>
      {s.texting ? (
        <span className={`${onDot} bg-teal-500/10 text-teal-700`} title="Texting on" aria-label="Texting on" role="img">
          <Icon name="message" className="h-3.5 w-3.5" />
        </span>
      ) : (
        <button type="submit" formAction={turnOnTextingAction} name="tid" value={s.id} className={`${onDot} bg-ink/[0.05] text-muted transition-colors hover:bg-navy/10 hover:text-navy`} title="Turn on texting ($0.10/mo)" aria-label="Turn on texting">
          <Icon name="message" className="h-3.5 w-3.5" />
        </button>
      )}
    </span>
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
        <div className={okBox}>Moved to Highlander: {setup.moved.map((n) => fmtNumber(n)).join(", ")}.</div>
      )}
      {setup && setup.added.length > 0 && (
        <div className={okBox}>Calls are on for {setup.added.map((n) => fmtNumber(n)).join(", ")}.</div>
      )}

      {routing ? (
        <CallRoutingPanel routing={routing} cell={cell} />
      ) : (
        <form action={saveMyCell} className={`${card} flex flex-col gap-4 p-5 sm:p-6`}>
          <CardHead icon="phone" title="Your cell" />
          <div className="flex items-center gap-2">
            <input name="cell" type="tel" defaultValue={cell ? fmtNumber(cell) : ""} placeholder="Your cell" aria-label="Your cell" className={`${field} max-w-[240px]`} />
            <button type="submit" className={btnPrimary}>
              Save
            </button>
          </div>
        </form>
      )}

      <form action={saveNumberSettings} className={`${card} flex flex-col gap-5 p-5 sm:p-6`}>
        <CardHead icon="numbers" title="Numbers" />
        {ghlProblem && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
            <span className="font-semibold">GHL only gave its main number.</span> In GHL → Settings → Private Integrations, turn on <span className="font-medium">View Phone Numbers</span>, or add them
            below.
          </div>
        )}
        <Group title="GHL" lines={ghl} />
        <Group title="Telnyx" lines={telnyx} setup={setup?.numbers} />
        <div className="flex justify-end">
          <button type="submit" className={btnPrimary}>
            Save
          </button>
        </div>
      </form>

      <TestCalls numbers={telnyx.map((l) => ({ number: l.number, label: l.label }))} defaultTo={ghl.find((l) => !l.manual && !l.sourceName)?.number ?? ""} />

      <form action={addManualNumber} className={`${card} flex flex-col gap-4 p-5 sm:p-6`}>
        <CardHead icon="plus" title="Add a GHL number" />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,0.9fr)_auto] sm:items-center sm:gap-3">
          <input name="number" type="tel" required placeholder="Phone number" aria-label="Phone number to add" className={field} />
          <input name="label" placeholder="Name" maxLength={MAX_LABEL} aria-label="Name for the new number" className={field} />
          <RoleMenu name="role" value="" label="Who the new number is for" />
          <button type="submit" className={btnSecondary}>
            Add
          </button>
        </div>
      </form>
    </div>
  );
}
