"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { callLines, telnyxCall, telnyxHangup, type CallLines } from "./call-actions";

/** A call someone pressed: who, and where the GHL way of calling it goes. */
export type PendingCall = { phone: string | null | undefined; name?: string; href: string | undefined; target?: string };

const CallContext = createContext<{ lines: CallLines | null; pick: (c: PendingCall) => void } | null>(null);

// One lookup per page (both numbers), refreshed after 5 minutes.
let cached: { at: number; p: Promise<CallLines | null> } | null = null;
function loadLines() {
  if (!cached || Date.now() - cached.at > 5 * 60_000) cached = { at: Date.now(), p: callLines().catch(() => null) };
  return cached.p;
}

export const fmtNumber = (v: string | null | undefined) => {
  const d = (v ?? "").replace(/\D/g, "").slice(-10);
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : v || "";
};

/** Is there a choice to make? Only when My Dialer (Telnyx) is connected; otherwise calls go out on GHL as before. */
export function useCallPicker(): ((c: PendingCall) => void) | null {
  const ctx = useContext(CallContext);
  return ctx?.lines?.telnyx ? ctx.pick : null;
}

export function CallChooserHost({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CallLines | null>(null);
  const [pending, setPending] = useState<PendingCall | null>(null);
  useEffect(() => {
    let live = true;
    void loadLines().then((l) => live && setLines(l));
    return () => {
      live = false;
    };
  }, []);
  return (
    <CallContext.Provider value={{ lines, pick: setPending }}>
      {children}
      {/* Inside an open modal (the Single Line Dialer) when there is one: anything outside it can't be clicked. */}
      {pending && lines && createPortal(<CallChooser call={pending} lines={lines} onClose={() => setPending(null)} />, document.querySelector("dialog[open]") ?? document.body)}
    </CallContext.Provider>
  );
}

const PHONE = (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
  </svg>
);

function CallChooser({ call, lines, onClose }: { call: PendingCall; lines: CallLines; onClose: () => void }) {
  const [state, setState] = useState<{ kind: "pick" } | { kind: "dialing" } | { kind: "live"; callId: string } | { kind: "error"; msg: string }>({ kind: "pick" });
  const t = lines.telnyx!;
  const telnyxBlocked = t.error ? t.error : !t.number ? "No Telnyx number on your My Dialer account yet." : !t.cellReady ? "Add your cell in My Dialer → Settings first: Telnyx rings it once they answer." : !call.phone ? "No phone number on this contact." : null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && state.kind !== "live" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, state.kind]);

  const viaGhl = () => {
    onClose();
    if (!call.href) return;
    if (call.target) window.open(call.href, call.target);
    else window.location.href = call.href;
  };
  const viaTelnyx = async () => {
    setState({ kind: "dialing" });
    const r = await telnyxCall(call.phone!);
    setState("error" in r ? { kind: "error", msg: r.error } : { kind: "live", callId: r.callId });
  };
  const hangUp = async () => {
    if (state.kind === "live") await telnyxHangup(state.callId);
    onClose();
  };

  const option = "flex w-full items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 text-left transition-colors hover:border-navy/40 hover:bg-navy/[0.03] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-line disabled:hover:bg-white";
  return (
    <>
      <div className="fixed inset-0 z-[200] bg-ink/30" onClick={state.kind === "live" ? undefined : onClose} />
      <div role="dialog" aria-label="Call from" className="fixed left-1/2 top-1/2 z-[201] w-[min(380px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-5 shadow-[0_24px_60px_-16px_rgba(17,17,16,0.35)]">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-base font-semibold text-ink">Call {call.name || fmtNumber(call.phone)}</div>
            {call.name && call.phone && <div className="text-sm tabular-nums text-muted">{fmtNumber(call.phone)}</div>}
          </div>
          {state.kind !== "live" && (
            <button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-canvas text-ink/60 hover:bg-line hover:text-ink">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          )}
        </div>

        {state.kind === "pick" || state.kind === "error" ? (
          <div className="space-y-2">
            <div className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted/80">Call from</div>
            <button type="button" onClick={viaGhl} disabled={!call.href} className={option}>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy/10 text-navy">{PHONE}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-ink">GHL number</span>
                <span className="block text-xs tabular-nums text-muted">{lines.ghl ? fmtNumber(lines.ghl) : "LeadConnector"} · opens the contact in GHL</span>
              </span>
            </button>
            <button type="button" onClick={() => void viaTelnyx()} disabled={!!telnyxBlocked} title={telnyxBlocked ?? undefined} className={option}>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-700">{PHONE}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-ink">Telnyx number</span>
                <span className="block text-xs tabular-nums text-muted">{t.number ? fmtNumber(t.number) : "Not set up"} · rings your cell to connect</span>
              </span>
            </button>
            {(telnyxBlocked || state.kind === "error") && (
              <p className="pt-1 text-xs text-red-600">{state.kind === "error" ? state.msg : telnyxBlocked}</p>
            )}
          </div>
        ) : (
          <div className="space-y-4 text-center">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-emerald-700">{PHONE}</div>
            <div>
              <div className="text-sm font-semibold text-ink">{state.kind === "dialing" ? "Starting the call…" : "Calling from " + fmtNumber(t.number)}</div>
              <div className="mt-1 text-xs text-muted">When they pick up, Telnyx rings your cell and connects you.</div>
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
