"use client";

import { useRef, useState } from "react";
import type { CallRouting, VoicemailDrop } from "@/lib/hub/call-routing";
import { MAX_DROPS, MAX_FORWARD, RING_SECS } from "@/lib/hub/call-routing";
import { Menu } from "../dialer/_ui/bits";
import { deleteDrop, saveDrop, saveForwarding, saveVoicemail } from "./call-routing-actions";
import { saveMyCell } from "./number-actions";
import { CardHead, Icon, rowBtn } from "./SettingsIcon";
import { btnPrimary, btnSecondary, card, chip, field, fieldLabel } from "../_ui/look";

const fmt = (v: string) => {
  const d = v.replace(/\D/g, "").slice(-10);
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : v;
};
const digits = (v: string) => v.replace(/\D/g, "").length;
const step = "grid h-6 w-6 shrink-0 place-items-center rounded-full bg-navy/10 text-xs font-semibold tabular-nums text-navy";
const textarea = `${field} h-auto min-h-[5.5rem] resize-none py-2 leading-relaxed`;
const danger = "hover:!bg-red-50 hover:!text-red-600";

/** Settings → Phone Numbers: who rings for an incoming call, voicemail, and voicemail drops for the Dialer. */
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
  const [editCell, setEditCell] = useState(!cell);
  const move = (i: number, by: number) =>
    setList((l) => {
      const n = [...l];
      [n[i], n[i + by]] = [n[i + by], n[i]];
      return n;
    });
  const addNumber = () => {
    if (digits(add) < 10 || list.length >= MAX_FORWARD) return;
    setList((l) => [...l, add.trim()]);
    setAdd("");
  };
  return (
    <>
      {/* Your cell saves on its own; its field sits in row 1 below. */}
      <form id="cell-form" action={saveMyCell} className="hidden" />
      <form action={saveForwarding} className={`${card} flex flex-col gap-4 p-5 sm:p-6`}>
        <CardHead icon="forward" title="Call forwarding" />
        {list.map((n) => (
          <input key={n} type="hidden" name="forward" value={n} />
        ))}
        <input type="hidden" name="ringSecs" value={secs} />
        <ol className="divide-y divide-line rounded-lg border border-line">
          <li className="flex min-h-[52px] items-center gap-3 px-3 py-2">
            <span className={step}>1</span>
            {editCell ? (
              <>
                <input form="cell-form" name="cell" type="tel" defaultValue={cell ? fmt(cell) : ""} placeholder="Your cell" aria-label="Your cell" autoFocus={!!cell} className={`${field} flex-1`} />
                <button type="submit" form="cell-form" className={btnPrimary}>
                  Save
                </button>
                {cell && (
                  <button type="button" onClick={() => setEditCell(false)} className={rowBtn} aria-label="Cancel" title="Cancel">
                    <Icon name="x" />
                  </button>
                )}
              </>
            ) : (
              <>
                <span className="min-w-0 flex-1 truncate text-sm">
                  <span className="font-medium tabular-nums text-ink">{cell ? fmt(cell) : ""}</span>
                  <span className="ml-2 text-muted">Your cell</span>
                </span>
                <button type="button" onClick={() => setEditCell(true)} className={rowBtn} aria-label="Change your cell" title="Change your cell">
                  <Icon name="pencil" />
                </button>
              </>
            )}
          </li>
          {list.map((n, i) => (
            <li key={n} className="flex min-h-[52px] items-center gap-3 px-3 py-2">
              <span className={step}>{i + 2}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium tabular-nums text-ink">{fmt(n)}</span>
              <div className="flex items-center">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className={rowBtn} aria-label={`Ring ${fmt(n)} earlier`} title="Ring earlier">
                  <Icon name="up" />
                </button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === list.length - 1} className={rowBtn} aria-label={`Ring ${fmt(n)} later`} title="Ring later">
                  <Icon name="down" />
                </button>
                <button type="button" onClick={() => setList((l) => l.filter((x) => x !== n))} className={`${rowBtn} ${danger}`} aria-label={`Remove ${fmt(n)}`} title="Remove">
                  <Icon name="trash" />
                </button>
              </div>
            </li>
          ))}
          {list.length < MAX_FORWARD && (
            <li className="flex items-center gap-3 px-3 py-2">
              <span className={`${step} bg-transparent text-muted ring-1 ring-inset ring-line`}>
                <Icon name="plus" className="h-3.5 w-3.5" />
              </span>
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
                placeholder="Add a number"
                aria-label="Add a number to ring next"
                className={`${field} flex-1`}
              />
              <button type="button" onClick={addNumber} disabled={digits(add) < 10} className={btnSecondary}>
                Add
              </button>
            </li>
          )}
        </ol>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Menu
            icon="clock"
            title="Ring each number for"
            label={`Ring ${secs} sec each`}
            options={RING_SECS.map((s) => ({ value: String(s), label: `${s} seconds` }))}
            value={[String(secs)]}
            onChange={([v]) => setSecs(Number(v) || secs)}
            className="w-auto"
          />
          <button type="submit" className={btnPrimary}>
            Save
          </button>
        </div>
      </form>
    </>
  );
}

function Voicemail({ routing }: { routing: CallRouting }) {
  const [on, setOn] = useState(routing.voicemail.on);
  return (
    <form action={saveVoicemail} className={`${card} flex flex-col gap-4 p-5 sm:p-6`}>
      <CardHead icon="voicemail" title="Voicemail">
        <div className="flex gap-1.5" role="group" aria-label="Voicemail">
          {[true, false].map((v) => (
            <button key={String(v)} type="button" onClick={() => setOn(v)} aria-pressed={on === v} className={chip(on === v)}>
              {v ? "On" : "Off"}
            </button>
          ))}
        </div>
      </CardHead>
      {on && <input type="hidden" name="on" value="on" />}
      <div className={on ? "flex flex-col gap-3" : "hidden"}>
        <label>
          <span className={fieldLabel}>Greeting</span>
          <textarea name="greeting" defaultValue={routing.voicemail.greeting} rows={3} maxLength={600} className={textarea} />
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className={on ? "min-w-0 flex-1" : "hidden"}>
          <Recording url={routing.voicemail.audioUrl} />
        </div>
        <button type="submit" className={`${btnPrimary} ml-auto`}>
          Save
        </button>
      </div>
    </form>
  );
}

/** An uploaded recording (plays instead of the words): play it, replace it, or remove it. */
function Recording({ url }: { url: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState("");
  const [removed, setRemoved] = useState(false);
  const showing = url && !removed && !picked;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        ref={input}
        type="file"
        name="audio"
        accept="audio/mpeg,audio/mp3,audio/wav,.mp3,.wav"
        tabIndex={-1}
        aria-hidden
        className="sr-only"
        onChange={(e) => setPicked(e.target.files?.[0]?.name ?? "")}
      />
      {removed && <input type="hidden" name="removeAudio" value="1" />}
      {showing && (
        <>
          <audio controls preload="none" src={url} className="h-9 min-w-0 max-w-full flex-1" />
          <button type="button" onClick={() => setRemoved(true)} className={`${rowBtn} ${danger}`} aria-label="Remove recording" title="Remove recording">
            <Icon name="trash" />
          </button>
        </>
      )}
      <button type="button" onClick={() => input.current?.click()} className={`${btnSecondary} max-w-full`}>
        <Icon name={picked ? "check" : "upload"} className={`h-4 w-4 ${picked ? "text-navy" : "text-muted"}`} />
        <span className="truncate">{picked || (showing ? "Replace recording" : "Upload recording")}</span>
      </button>
      {picked && (
        <button
          type="button"
          onClick={() => {
            if (input.current) input.current.value = "";
            setPicked("");
          }}
          className={rowBtn}
          aria-label="Clear the picked file"
          title="Clear"
        >
          <Icon name="x" />
        </button>
      )}
    </div>
  );
}

function Drops({ drops }: { drops: VoicemailDrop[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <div className={`${card} flex flex-col gap-4 p-5 sm:p-6`}>
      <CardHead icon="mic" title="Voicemail drops">
        {drops.length < MAX_DROPS && editing !== "new" && (
          <button type="button" onClick={() => setEditing("new")} className={btnSecondary}>
            <Icon name="plus" className="h-4 w-4 text-muted" />
            New
          </button>
        )}
      </CardHead>
      {drops.length === 0 && editing !== "new" && <p className="rounded-lg border border-dashed border-line px-4 py-5 text-center text-sm text-muted">No drops yet</p>}
      {drops.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {drops.map((d) =>
            editing === d.id ? (
              <li key={d.id} className="p-3 sm:p-4">
                <DropForm drop={d} onCancel={() => setEditing(null)} />
              </li>
            ) : (
              <li key={d.id} className="flex items-center gap-3 px-3 py-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink/[0.05] text-muted">
                  <Icon name={d.audioUrl ? "mic" : "message"} className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-ink">{d.name}</div>
                  <div className="truncate text-xs text-muted">{d.audioUrl ? "Recording" : d.text}</div>
                </div>
                <button type="button" onClick={() => setEditing(d.id)} className={rowBtn} aria-label={`Edit ${d.name}`} title="Edit">
                  <Icon name="pencil" />
                </button>
                <form action={deleteDrop}>
                  <input type="hidden" name="id" value={d.id} />
                  <button type="submit" className={`${rowBtn} ${danger}`} aria-label={`Remove ${d.name}`} title="Remove">
                    <Icon name="trash" />
                  </button>
                </form>
              </li>
            ),
          )}
        </ul>
      )}
      {editing === "new" && (
        <div className="rounded-lg border border-line p-3 sm:p-4">
          <DropForm onCancel={() => setEditing(null)} />
        </div>
      )}
    </div>
  );
}

function DropForm({ drop, onCancel }: { drop?: VoicemailDrop; onCancel: () => void }) {
  return (
    <form action={saveDrop} className="flex flex-col gap-3">
      {drop && <input type="hidden" name="id" value={drop.id} />}
      <label>
        <span className={fieldLabel}>Name</span>
        <input name="name" defaultValue={drop?.name ?? ""} required maxLength={60} placeholder="Buyer follow-up" className={field} />
      </label>
      <label>
        <span className={fieldLabel}>Message</span>
        <textarea name="text" defaultValue={drop?.text ?? ""} rows={3} maxLength={600} placeholder="Hey, it's Steven with Highlander…" className={textarea} />
      </label>
      <Recording url={drop?.audioUrl ?? null} />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={btnSecondary}>
          Cancel
        </button>
        <button type="submit" className={btnPrimary}>
          Save
        </button>
      </div>
    </form>
  );
}
