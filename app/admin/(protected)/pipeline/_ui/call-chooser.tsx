"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { pickDefault, ROLE_LABEL, type NumberRole } from "@/lib/hub/number-roles";
import { Menu } from "../../dialer/_ui/bits";
import { chip } from "../../_ui/look";
import type { CallStatus } from "@/lib/hub/call-status";
import { callLines, telnyxCall, telnyxCallStatus, telnyxHangup, type CallLines, type CallNumber } from "./call-actions";

/** A call someone pressed: who, and where the GHL way of calling it goes. */
export type PendingCall = { phone: string | null | undefined; name?: string; href: string | undefined; target?: string };

type Ctx = {
  lines: CallLines | null;
  pick: (c: PendingCall) => void;
  /** The number calls go out on (Call from), defaulted to the one set up for this board's audience. */
  fromId: string;
  setFromId: (id: string) => void;
  /** On in a running dialer: Call goes straight out on `fromId` instead of asking. */
  setAuto: (on: boolean) => void;
};
const CallContext = createContext<Ctx | null>(null);

// One lookup per page, refreshed after 5 minutes.
let cached: { at: number; p: Promise<CallLines | null> } | null = null;
function loadLines() {
  if (!cached || Date.now() - cached.at > 5 * 60_000) cached = { at: Date.now(), p: callLines().catch(() => null) };
  return cached.p;
}

export const fmtNumber = (v: string | null | undefined) => {
  const d = (v ?? "").replace(/\D/g, "").slice(-10);
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : v || "";
};

const lastKey = (prefer: NumberRole | null) => `hlr-call-from:${prefer ?? "any"}`;

/** Is there a choice to make? Only with a Telnyx number; otherwise calls go out on GHL as before. */
export function useCallPicker(): ((c: PendingCall) => void) | null {
  const ctx = useContext(CallContext);
  return ctx?.lines?.numbers.some((n) => n.via === "telnyx") ? ctx.pick : null;
}

/** Call from: the numbers, the one picked, and a way to change it. */
export function useCallFrom() {
  const ctx = useContext(CallContext);
  const numbers = ctx?.lines?.numbers ?? null;
  return { numbers, fromId: ctx?.fromId ?? "", setFromId: ctx?.setFromId ?? (() => {}), setAuto: ctx?.setAuto ?? (() => {}), line: numbers?.find((n) => n.id === ctx?.fromId) ?? null };
}

/** `prefer`: whose numbers to start on (the board's audience). */
export function CallChooserHost({ prefer = null, children }: { prefer?: NumberRole | null; children: ReactNode }) {
  const [lines, setLines] = useState<CallLines | null>(null);
  const [pending, setPending] = useState<{ call: PendingCall; direct: CallNumber | null } | null>(null);
  const [fromId, setFrom] = useState("");
  const [auto, setAuto] = useState(false);
  useEffect(() => {
    let live = true;
    void loadLines().then((l) => {
      if (!live) return;
      setLines(l);
      const usable = (l?.numbers ?? []).map((n) => ({ ...n, disabled: n.blocked }));
      setFrom(pickDefault(usable, prefer, window.localStorage.getItem(lastKey(prefer)))?.id ?? "");
    });
    return () => {
      live = false;
    };
  }, [prefer]);
  const setFromId = useCallback(
    (id: string) => {
      setFrom(id);
      window.localStorage.setItem(lastKey(prefer), id);
    },
    [prefer],
  );
  const pick = useCallback(
    (call: PendingCall) => {
      const from = lines?.numbers.find((n) => n.id === fromId && !n.blocked) ?? null;
      if (auto && from?.via === "ghl") return openGhl(call);
      setPending({ call, direct: auto && from?.via === "telnyx" && call.phone ? from : null });
    },
    [auto, fromId, lines],
  );
  return (
    <CallContext.Provider value={{ lines, pick, fromId, setFromId, setAuto }}>
      {children}
      {/* Inside an open modal (the Single Line Dialer) when there is one: anything outside it can't be clicked. */}
      {pending &&
        lines &&
        createPortal(
          <CallChooser call={pending.call} direct={pending.direct} lines={lines} fromId={fromId} onPick={setFromId} onClose={() => setPending(null)} />,
          document.querySelector("dialog[open]") ?? document.body,
        )}
    </CallContext.Provider>
  );
}

function openGhl(call: PendingCall) {
  if (!call.href) return;
  if (call.target) window.open(call.href, call.target);
  else window.location.href = call.href;
}

const PHONE = (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
  </svg>
);

const CHECK = (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

/** Call from on the dialer's start screen: every number as a card, the board's own marked "For {audience}". */
export function CallFromPicker() {
  const { numbers, fromId, setFromId } = useCallFrom();
  if (!numbers?.length) return null;
  const blocked = numbers.find((n) => n.blocked)?.blocked;
  return (
    <div role="radiogroup" aria-label="Call from" className="space-y-2">
      {[...numbers]
        .sort((a, b) => Number(!!a.blocked) - Number(!!b.blocked))
        .map((n) => {
          const on = n.id === fromId;
          return (
            <button
              key={n.id}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={!!n.blocked}
              onClick={() => setFromId(n.id)}
              className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                on ? "border-navy bg-navy/[0.04] ring-1 ring-navy" : "border-line bg-white hover:border-ink/25"
              }`}
            >
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${n.via === "ghl" ? "bg-navy/10 text-navy" : "bg-emerald-50 text-emerald-700"}`}>{PHONE}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold text-ink">{n.label}</span>
                  {n.role && <span className="shrink-0 rounded-full bg-ink/[0.05] px-2 py-0.5 text-[11px] font-medium text-ink/70">{ROLE_LABEL[n.role]}</span>}
                </span>
                <span className="mt-0.5 block text-xs tabular-nums text-muted">
                  {fmtNumber(n.number)} · {n.blocked ? "not set up" : n.via === "ghl" ? "opens the contact in GHL" : "rings your cell to connect"}
                </span>
              </span>
              <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${on ? "border-navy bg-navy text-white" : "border-line text-transparent"}`}>{CHECK}</span>
            </button>
          );
        })}
      {blocked && <p className="px-1 pt-1 text-[11px] leading-snug text-muted">{blocked}</p>}
    </div>
  );
}

/** Call from in the dialer header: change the number mid-session. */
export function CallFromMenu() {
  const { numbers, fromId, setFromId, line } = useCallFrom();
  const usable = (numbers ?? []).filter((n) => !n.blocked);
  if (!usable.length) return null;
  return (
    <Menu
      icon="phone"
      title="Call from"
      label={line ? `${line.label} · ${fmtNumber(line.number)}` : "Call from"}
      options={usable.map((n) => ({ value: n.id, label: n.label, hint: fmtNumber(n.number) }))}
      value={[fromId]}
      onChange={([v]) => v && setFromId(v)}
      align="right"
    />
  );
}

const DROP_KEY = "hlr-vm-drop";
const STATUS: Partial<Record<CallStatus, string>> = {
  listening: "Picked up · checking for voicemail…",
  connecting: "They picked up · ringing your cell",
  voicemail: "Voicemail · waiting for the beep…",
  leaving: "Leaving your voicemail…",
  left: "Voicemail left ✓",
  ended: "Call ended",
};

function CallChooser({
  call,
  direct,
  lines,
  fromId,
  onPick,
  onClose,
}: {
  call: PendingCall;
  direct: CallNumber | null;
  lines: CallLines;
  fromId: string;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const [state, setState] = useState<{ kind: "pick" } | { kind: "dialing"; from: CallNumber } | { kind: "live"; callId: string; from: CallNumber } | { kind: "error"; msg: string }>(
    direct ? { kind: "dialing", from: direct } : { kind: "pick" },
  );
  // The voicemail drop to leave if a machine answers; remembered between calls.
  const [drop, setDropState] = useState<string | null>(() => {
    const saved = typeof window === "undefined" ? null : window.localStorage.getItem(DROP_KEY);
    return saved && lines.drops.some((d) => d.id === saved) ? saved : null;
  });
  const dropRef = useRef(drop);
  const setDrop = (id: string | null) => {
    setDropState(id);
    dropRef.current = id;
    if (id) window.localStorage.setItem(DROP_KEY, id);
    else window.localStorage.removeItem(DROP_KEY);
  };
  const [status, setStatus] = useState<CallStatus | null>(null);

  const viaTelnyx = useCallback(
    async (from: CallNumber) => {
      setState({ kind: "dialing", from });
      const r = await telnyxCall(call.phone!, from.number, dropRef.current);
      setState("error" in r ? { kind: "error", msg: r.error } : { kind: "live", callId: r.callId, from });
    },
    [call.phone],
  );

  // Straight from a running dialer: no question, the call starts on the number picked (with the saved drop).
  useEffect(() => {
    if (!direct || !call.phone) return;
    let live = true;
    void telnyxCall(call.phone, direct.number, dropRef.current).then((r) => live && setState("error" in r ? { kind: "error", msg: r.error } : { kind: "live", callId: r.callId, from: direct }));
    return () => {
      live = false;
    };
  }, [direct, call.phone]);

  // Live: follow the call (person or machine, voicemail left, ended) every 2 seconds until it's over.
  const liveId = state.kind === "live" ? state.callId : null;
  useEffect(() => {
    if (!liveId) return;
    let live = true;
    const tick = async () => {
      const s = await telnyxCallStatus(liveId).catch(() => null);
      if (!live) return;
      setStatus(s);
      if (s !== "left" && s !== "ended") timer = setTimeout(tick, 2000);
    };
    let timer = setTimeout(tick, 1500);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [liveId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && state.kind !== "live" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, state.kind]);

  const choose = (n: CallNumber) => {
    onPick(n.id);
    if (n.via === "ghl") {
      onClose();
      openGhl(call);
    } else void viaTelnyx(n);
  };
  const hangUp = async () => {
    if (state.kind === "live") await telnyxHangup(state.callId);
    onClose();
  };

  const option = (on: boolean) =>
    `flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors hover:border-navy/40 hover:bg-navy/[0.03] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-line disabled:hover:bg-white ${on ? "border-navy/50 bg-navy/[0.03]" : "border-line bg-white"}`;
  const ordered = [...lines.numbers].sort((a, b) => Number(b.id === fromId) - Number(a.id === fromId));
  const firstBlock = lines.numbers.find((n) => n.blocked)?.blocked;
  return (
    <>
      <div className="fixed inset-0 z-[200] bg-ink/30" onClick={state.kind === "live" || state.kind === "dialing" ? undefined : onClose} />
      <div role="dialog" aria-label="Call from" className="fixed left-1/2 top-1/2 z-[201] w-[min(400px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-5 shadow-[0_24px_60px_-16px_rgba(17,17,16,0.35)]">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-base font-semibold text-ink">Call {call.name || fmtNumber(call.phone)}</div>
            {call.name && call.phone && <div className="text-sm tabular-nums text-muted">{fmtNumber(call.phone)}</div>}
          </div>
          {state.kind !== "live" && state.kind !== "dialing" && (
            <button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-canvas text-ink/60 hover:bg-line hover:text-ink">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          )}
        </div>

        {state.kind === "pick" || state.kind === "error" ? (
          <div className="space-y-2">
            {lines.drops.length > 0 && (
              <div className="pb-2">
                <div className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-muted/80">If voicemail answers</div>
                <div className="flex flex-wrap gap-1.5">
                  {[{ id: null as string | null, name: "Don't leave one" }, ...lines.drops].map((d) => (
                    <button key={d.id ?? "none"} type="button" onClick={() => setDrop(d.id)} aria-pressed={drop === d.id} className={chip(drop === d.id)}>
                      {d.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted/80">Call from</div>
            <div className="max-h-[50vh] space-y-2 overflow-y-auto">
              {ordered.map((n) => {
                const off = n.via === "ghl" ? !call.href : !!n.blocked || !call.phone;
                return (
                  <button key={n.id} type="button" onClick={() => choose(n)} disabled={off} title={n.blocked} className={option(n.id === fromId)}>
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${n.via === "ghl" ? "bg-navy/10 text-navy" : "bg-emerald-50 text-emerald-700"}`}>{PHONE}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{n.label}</span>
                      <span className="block text-xs tabular-nums text-muted">
                        {fmtNumber(n.number)} · {n.via === "ghl" ? "opens the contact in GHL" : "rings your cell to connect"}
                      </span>
                    </span>
                    {n.id === fromId && <span className="shrink-0 text-[11px] font-medium text-navy">Default</span>}
                  </button>
                );
              })}
            </div>
            {(state.kind === "error" || firstBlock) && <p className="pt-1 text-xs text-red-600">{state.kind === "error" ? state.msg : firstBlock}</p>}
          </div>
        ) : (
          <div className="space-y-4 text-center">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-emerald-700">{PHONE}</div>
            <div>
              <div className="text-sm font-semibold text-ink">
                {state.kind === "dialing" ? "Starting the call…" : status && STATUS[status] ? STATUS[status] : `Calling from ${state.from.label}`}
              </div>
              <div className="mt-1 text-xs tabular-nums text-muted">
                {fmtNumber(state.from.number)} · {drop && lines.drops.some((d) => d.id === drop) ? `a person rings your cell; voicemail gets "${lines.drops.find((d) => d.id === drop)!.name}".` : "when they pick up, Telnyx rings your cell and connects you."}
              </div>
            </div>
            <div className="flex justify-center gap-2">
              {state.kind === "live" && (
                <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm font-medium text-muted hover:text-ink">
                  Close
                </button>
              )}
              <button type="button" onClick={() => void hangUp()} disabled={state.kind === "dialing"} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">
                Hang up
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
