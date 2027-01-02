"use client";

import { useState } from "react";
import type { CallRouting, VoicemailDrop } from "@/lib/hub/call-routing";
import { MAX_DROPS, MAX_FORWARD, RING_SECS } from "@/lib/hub/call-routing";
import { deleteDrop, saveDrop, saveForwarding, saveVoicemail } from "./call-routing-actions";
import { btnPrimary, btnSecondary, card, cardTitle, chip, field, fieldLabel } from "../_ui/look";

const fmt = (v: string) => {
  const d = v.replace(/\D/g, "").slice(-10);
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : v;
};
const iconBtn = "grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-canvas hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent";
const fileInput = "text-xs text-muted file:mr-2 file:rounded-md file:border-0 file:bg-ink/[0.06] file:px-2.5 file:py-1.5 file:text-xs file:font-medium file:text-ink";

/** Settings → Phone Numbers → who rings for an incoming call, voicemail, and voicemail drops for the Dialer. */
export default function CallRoutingPanel({ routing, cell }: { routing: CallRouting; cell: string | null }) {
  return (
    <>
      <Forwarding routing={routing} cell={cell} />
      <Voicemail routing={routing} />
      <Drops drops={routing.drops} />
    </>
  );
}

function Forwarding({ routing, cell }: { routing: CallRouting; cell: string | null }) {
  const [list, setList] = useState(routing.forward);
  const [add, setAdd] = useState("");
  const [secs, setSecs] = useState(routing.ringSecs);
  const move = (i: number, by: number) =>
    setList((l) => {
      const n = [...l];
      [n[i], n[i + by]] = [n[i + by], n[i]];
      return n;
    });
  const addNumber = () => {
    const d = add.replace(/\D/g, "");
    if (d.length < 10 || list.length >= MAX_FORWARD) return;
    setList((l) => [...l, add.trim()]);
    setAdd("");
  };
  return (
    <form action={saveForwarding} className={`${card} flex flex-col gap-4 p-5 sm:p-6`}>
      <h2 className={cardTitle}>Call forwarding</h2>
      {list.map((n) => (
        <input key={n} type="hidden" name="forward" value={n} />
      ))}
      <input type="hidden" name="ringSecs" value={secs} />
      <ol className="divide-y divide-line rounded-lg border border-line">
        <li className="flex items-center gap-3 px-3 py-2.5">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-navy/10 text-xs font-semibold text-navy">1</span>
          <span className="min-w-0 flex-1 text-sm">
            <span className="font-medium text-ink">Your cell</span>
            <span className="ml-2 tabular-nums text-muted">{cell ? fmt(cell) : "not set"}</span>
          </span>
        </li>
        {list.map((n, i) => (
          <li key={n} className="flex items-center gap-3 px-3 py-2">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-navy/10 text-xs font-semibold text-navy">{i + 2}</span>
            <span className="min-w-0 flex-1 text-sm font-medium tabular-nums text-ink">{fmt(n)}</span>
            <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className={iconBtn} aria-label="Ring earlier" title="Ring earlier">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m6 15 6-6 6 6" /></svg>
            </button>
            <button type="button" onClick={() => move(i, 1)} disabled={i === list.length - 1} className={iconBtn} aria-label="Ring later" title="Ring later">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
            </button>
            <button type="button" onClick={() => setList((l) => l.filter((x) => x !== n))} className={`${iconBtn} hover:!text-red-600`} aria-label="Remove" title="Remove">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </li>
        ))}
        {list.length < MAX_FORWARD && (
          <li className="flex items-center gap-2 px-3 py-2">
            <input
              value={add}
              onChange={(e) => setAdd(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addNumber();
                }
              }}
              type="tel"
              placeholder="Add a number to ring next"
              aria-label="Add a number to ring next"
              className={`${field} h-9 flex-1`}
            />
            <button type="button" onClick={addNumber} disabled={add.replace(/\D/g, "").length < 10} className={`${btnSecondary} h-9 px-3`}>
              Add
            </button>
          </li>
        )}
      </ol>
      <div>
        <span className={fieldLabel}>Ring each for</span>
        <div className="flex flex-wrap gap-1.5">
          {RING_SECS.map((s) => (
            <button key={s} type="button" onClick={() => setSecs(s)} aria-pressed={secs === s} className={chip(secs === s)}>
              {s} sec
            </button>
          ))}
        </div>
      </div>
      <div>
        <button type="submit" className={btnPrimary}>
          Save forwarding
        </button>
      </div>
    </form>
  );
}

function Voicemail({ routing }: { routing: CallRouting }) {
  const [on, setOn] = useState(routing.voicemail.on);
  return (
    <form action={saveVoicemail} className={`${card} flex flex-col gap-4 p-5 sm:p-6`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className={cardTitle}>Voicemail</h2>
        <div className="flex gap-1.5">
          {[true, false].map((v) => (
            <button key={String(v)} type="button" onClick={() => setOn(v)} aria-pressed={on === v} className={chip(on === v)}>
              {v ? "On" : "Off"}
            </button>
          ))}
        </div>
      </div>
      {on && <input type="hidden" name="on" value="on" />}
      <div className={on ? "flex flex-col gap-4" : "hidden"}>
        <label>
          <span className={fieldLabel}>Greeting</span>
          <textarea name="greeting" defaultValue={routing.voicemail.greeting} rows={3} maxLength={600} className={`${field} h-auto min-h-[5.5rem] resize-none py-2`} />
        </label>
        <Recording name="audio" url={routing.voicemail.audioUrl} label="Or play your own recording" />
      </div>
      <div>
        <button type="submit" className={btnPrimary}>
          Save voicemail
        </button>
      </div>
    </form>
  );
}

/** An uploaded recording: play it, replace it, or remove it (falls back to the words read aloud). */
function Recording({ name, url, label }: { name: string; url: string | null; label: string }) {
  return (
    <div>
      <span className={fieldLabel}>{label}</span>
      {url && (
        <div className="mb-2 flex flex-wrap items-center gap-3">
          <audio controls preload="none" src={url} className="h-9 max-w-full" />
          <label className="flex items-center gap-1.5 text-xs text-muted">
            <input type="checkbox" name="removeAudio" value="1" /> Remove
          </label>
        </div>
      )}
      <input type="file" name={name} accept="audio/mpeg,audio/mp3,audio/wav,.mp3,.wav" aria-label={label} className={fileInput} />
    </div>
  );
}

function Drops({ drops }: { drops: VoicemailDrop[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <div className={`${card} flex flex-col gap-4 p-5 sm:p-6`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className={cardTitle}>Voicemail drops</h2>
        {drops.length < MAX_DROPS && editing !== "new" && (
          <button type="button" onClick={() => setEditing("new")} className={`${btnSecondary} h-8 px-3`}>
            New drop
          </button>
        )}
      </div>
      {drops.length === 0 && editing !== "new" && <p className="text-sm text-muted">None yet. A drop plays on a contact&apos;s voicemail after the beep when you call from the Dialer.</p>}
      {drops.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {drops.map((d) =>
            editing === d.id ? (
              <li key={d.id} className="p-3">
                <DropForm drop={d} onCancel={() => setEditing(null)} />
              </li>
            ) : (
              <li key={d.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-ink">{d.name}</div>
                  <div className="truncate text-xs text-muted">{d.audioUrl ? "Your recording" : d.text}</div>
                </div>
                {d.audioUrl && <audio controls preload="none" src={d.audioUrl} className="h-8 max-w-[220px]" />}
                <button type="button" onClick={() => setEditing(d.id)} className={`${btnSecondary} h-8 px-3`}>
                  Edit
                </button>
                <form action={deleteDrop}>
                  <input type="hidden" name="id" value={d.id} />
                  <button type="submit" className="h-8 rounded-lg px-2 text-xs font-medium text-muted hover:text-red-600">
                    Remove
                  </button>
                </form>
              </li>
            ),
          )}
        </ul>
      )}
      {editing === "new" && <DropForm onCancel={() => setEditing(null)} />}
    </div>
  );
}

function DropForm({ drop, onCancel }: { drop?: VoicemailDrop; onCancel: () => void }) {
  return (
    <form action={saveDrop} className="flex flex-col gap-3">
      {drop && <input type="hidden" name="id" value={drop.id} />}
      <label>
        <span className={fieldLabel}>Name</span>
        <input name="name" defaultValue={drop?.name ?? ""} required maxLength={60} placeholder="e.g. Buyer follow-up" className={field} />
      </label>
      <label>
        <span className={fieldLabel}>Message read aloud</span>
        <textarea name="text" defaultValue={drop?.text ?? ""} rows={3} maxLength={600} placeholder="Hey, it's Steven with Highlander. Call me back at…" className={`${field} h-auto min-h-[5.5rem] resize-none py-2`} />
      </label>
      <Recording name="audio" url={drop?.audioUrl ?? null} label="Or upload your recording (plays instead)" />
      <div className="flex gap-2">
        <button type="submit" className={btnPrimary}>
          Save drop
        </button>
        <button type="button" onClick={onCancel} className={btnSecondary}>
          Cancel
        </button>
      </div>
    </form>
  );
}
