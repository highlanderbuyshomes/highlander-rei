"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Mail, MessageSquare, Phone, PhoneCall, X } from "lucide-react";
import type { ListingAgent, ListingExtras } from "@/lib/search/listing-extras";
import { agentFirstText } from "@/lib/search/agent-text";
import { CallChooserHost, fmtNumber, useCallPicker } from "../pipeline/_ui/call-chooser";
import { addAgentLead, agentTextLines, senderFirstName, textAgent, type AgentLeadInput } from "./agent-lead";
import type { TextLine } from "@/lib/hub/text-lines";
import { notify } from "./toast";

export type ReachListing = { id: string; address: string; mlsNumber: string };

const digits = (p: string) => p.replace(/[^\d+]/g, "");
const street = (a: string) => a.split(",")[0];
const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
const leadInput = (a: ListingAgent, l: ReachListing) => ({ name: a.name, phone: a.phone, email: a.email, office: a.office, listing: { address: l.address, mlsNumber: l.mlsNumber } });

/** Reaching an agent makes them an Agent Outreach lead; one short notice says so. */
function track(a: ListingAgent, l: ReachListing, how: AgentLeadInput["how"]) {
  void addAgentLead({ ...leadInput(a, l), how }).then((r) => {
    if ("error" in r) notify(`Couldn't add ${a.name} to Agent Outreach: ${r.error}`, true);
    else if (r.created) notify(`${a.name} added to Agent Outreach`);
  });
}

// One lookup per page each: the agents per listing, and the sender's first name.
const agentsCache = new Map<string, Promise<ListingExtras | null>>();
export function loadAgents(id: string) {
  let p = agentsCache.get(id);
  if (!p) {
    p = fetch(`/api/admin/search/listing-extras?id=${encodeURIComponent(id)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    agentsCache.set(id, p);
    void p.then((v) => v || agentsCache.delete(id));
  }
  return p;
}
let senderP: Promise<string> | null = null;
const sender = () => (senderP ??= senderFirstName().catch(() => "Steven"));
let linesP: Promise<TextLine[]> | null = null;
export const loadTextLines = () => (linesP ??= agentTextLines().catch(() => []));

const LAST_LINE = "hlr-text-from";
/** "Text from": every GHL and Telnyx number, remembering the last one picked. */
export function useTextLine() {
  const [lines, setLines] = useState<TextLine[] | null>(null);
  const [lineId, setLineId] = useState("");
  useEffect(() => {
    void loadTextLines().then((l) => {
      setLines(l);
      const usable = l.filter((x) => !x.disabled);
      const last = typeof window !== "undefined" ? window.localStorage.getItem(LAST_LINE) : null;
      setLineId((usable.find((x) => x.id === last) ?? usable[0])?.id ?? "");
    });
  }, []);
  const pickLine = (id: string) => {
    setLineId(id);
    window.localStorage.setItem(LAST_LINE, id);
  };
  const line = lines?.find((l) => l.id === lineId) ?? null;
  return { lines, line, lineId, pickLine };
}

/** The "Text from" dropdown. */
export function TextFromSelect({ lines, lineId, onPick }: { lines: TextLine[] | null; lineId: string; onPick: (id: string) => void }) {
  const why = lines?.find((l) => l.disabled)?.disabled;
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-medium uppercase tracking-[0.08em] text-muted/80">Text from</span>
      <select
        value={lineId}
        onChange={(e) => onPick(e.target.value)}
        disabled={!lines?.length}
        className="h-10 w-full rounded-xl border border-line bg-white px-3 text-sm font-medium text-ink outline-none focus:border-navy/40"
      >
        {lines === null && <option>Loading numbers…</option>}
        {lines?.length === 0 && <option>No numbers found</option>}
        {(["ghl", "telnyx"] as const).map((via) => {
          const group = (lines ?? []).filter((l) => l.via === via);
          if (!group.length) return null;
          return (
            <optgroup key={via} label={via === "ghl" ? "GHL" : "Telnyx"}>
              {group.map((l) => (
                <option key={l.id} value={l.id} disabled={!!l.disabled}>
                  {fmtNumber(l.number)} · {l.label}
                  {l.disabled ? " (not set up)" : ""}
                </option>
              ))}
            </optgroup>
          );
        })}
      </select>
      {why && <span className="mt-1 block text-[11px] leading-snug text-muted">{why}</span>}
    </label>
  );
}

function useEscape(onClose: () => void) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
}

/** Text an agent: the opening message filled in, editable, sent from the GHL number. */
function TextComposer({ agent, listing, onClose }: { agent: ListingAgent; listing: ReachListing; onClose: () => void }) {
  const [msg, setMsg] = useState(() => agentFirstText(agent.name, listing.address, "Steven"));
  const touched = useRef(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const { lines, line, lineId, pickLine } = useTextLine();
  useEscape(onClose);
  useEffect(() => {
    void sender().then((name) => !touched.current && setMsg(agentFirstText(agent.name, listing.address, name)));
  }, [agent.name, listing.address]);
  const send = async () => {
    setBusy(true);
    setErr("");
    if (!line) return setErr("Pick a number to text from.");
    const r = await textAgent(leadInput(agent, listing), msg, { via: line.via, number: line.number });
    setBusy(false);
    if ("error" in r) return setErr(r.error);
    notify(r.created ? `Text sent · ${agent.name} added to Agent Outreach` : `Text sent to ${agent.name}`);
    onClose();
  };
  return createPortal(
    <>
      <div className="fixed inset-0 z-[180] bg-ink/30" onClick={onClose} />
      <div role="dialog" aria-label={`Text ${agent.name}`} className="fixed left-1/2 top-1/2 z-[181] w-[min(440px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-5 text-left text-ink shadow-[0_24px_60px_-16px_rgba(17,17,16,0.35)]">
        <div className="mb-4 flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-navy/10 text-sm font-semibold text-navy">{initials(agent.name)}</span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-semibold">{agent.name}</div>
            <div className="truncate text-xs tabular-nums text-muted">
              {fmtNumber(agent.phone)} · {street(listing.address)}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:bg-canvas hover:text-ink">
            <X size={16} />
          </button>
        </div>
        <div className="mb-3">
          <TextFromSelect lines={lines} lineId={lineId} onPick={pickLine} />
        </div>
        <textarea
          value={msg}
          onChange={(e) => {
            touched.current = true;
            setMsg(e.target.value);
          }}
          rows={4}
          className="w-full resize-none rounded-xl border border-line bg-canvas/40 px-3.5 py-3 text-sm leading-relaxed outline-none focus:border-navy/40 focus:bg-white"
        />
        {err && <p className="mt-1.5 text-xs text-red-600">{err}</p>}
        <div className="mt-4 flex items-center justify-between gap-3">
          <a href={`sms:${digits(agent.phone ?? "")}?&body=${encodeURIComponent(msg)}`} onClick={() => track(agent, listing, "Texted")} className="text-xs font-medium text-muted hover:text-navy">
            Use my phone
          </a>
          <button type="button" onClick={() => void send()} disabled={busy || !msg.trim() || !line} className="inline-flex items-center gap-2 rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy/90 disabled:opacity-50">
            <MessageSquare size={15} />
            {busy ? "Sending…" : "Send text"}
          </button>
        </div>
      </div>
    </>,
    document.body,
  );
}

/** One agent: who they are, and Call / Text (and Email in the full panel). */
export function AgentRow({ agent, listing, onAction, showEmail = false }: { agent: ListingAgent; listing: ReachListing; onAction?: () => void; showEmail?: boolean }) {
  const pick = useCallPicker();
  const [texting, setTexting] = useState(false);
  const call = () => {
    onAction?.();
    track(agent, listing, "Called");
    if (pick) pick({ phone: agent.phone, name: agent.name, href: `tel:${digits(agent.phone!)}` });
    else window.location.href = `tel:${digits(agent.phone!)}`;
  };
  const action = "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-[13px] font-semibold text-ink transition-colors hover:border-navy/40 hover:bg-navy/[0.04] hover:text-navy";
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy/10 text-xs font-semibold text-navy">{initials(agent.name)}</span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-ink">{agent.name}</div>
          <div className="truncate text-xs text-muted">{[agent.role === "Co-listing agent" ? "Co-list" : null, agent.office].filter(Boolean).join(" · ") || "Listing agent"}</div>
        </div>
        {agent.phone && <span className="shrink-0 text-xs tabular-nums text-muted">{fmtNumber(agent.phone)}</span>}
      </div>
      {agent.phone ? (
        <div className="flex gap-2">
          <button type="button" onClick={call} className={action}>
            <Phone size={14} /> Call
          </button>
          <button
            type="button"
            onClick={() => {
              onAction?.();
              setTexting(true);
            }}
            className={action}
          >
            <MessageSquare size={14} /> Text
          </button>
          {showEmail && agent.email && (
            <a href={`mailto:${agent.email}`} onClick={() => track(agent, listing, "Emailed")} className={`${action} flex-none px-3`} title={agent.email} aria-label="Email">
              <Mail size={14} />
            </a>
          )}
        </div>
      ) : (
        <p className="text-xs text-muted">No phone on the listing.</p>
      )}
      {texting && <TextComposer agent={agent} listing={listing} onClose={() => setTexting(false)} />}
    </div>
  );
}

/** One icon in the Deal Intelligence row; opens a floating card with the listing agents to call or text. */
export function RowReach({ listing, className }: { listing: ReachListing; className?: string }) {
  return (
    <CallChooserHost>
      <RowReachInner listing={listing} className={className} />
    </CallChooserHost>
  );
}

function RowReachInner({ listing, className }: { listing: ReachListing; className?: string }) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<ListingExtras | null | undefined>(undefined);
  const toggle = () => {
    setOpen((o) => !o);
    if (data === undefined) void loadAgents(listing.id).then(setData);
  };
  return (
    <>
      <button ref={btnRef} type="button" onClick={toggle} className={className} title="Call or text the listing agent" aria-label="Call or text the listing agent" aria-expanded={open}>
        <PhoneCall size={15} aria-hidden />
      </button>
      {open && <ReachCard anchor={btnRef} listing={listing} data={data} onClose={() => setOpen(false)} />}
    </>
  );
}

function ReachCard({ anchor, listing, data, onClose }: { anchor: React.RefObject<HTMLButtonElement | null>; listing: ReachListing; data: ListingExtras | null | undefined; onClose: () => void }) {
  const card = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  useEscape(onClose);
  // Below the icon, right-aligned to it; above when there's no room.
  useLayoutEffect(() => {
    const place = () => {
      const a = anchor.current?.getBoundingClientRect();
      const c = card.current;
      if (!a || !c) return;
      const w = c.offsetWidth;
      const h = c.offsetHeight;
      const top = a.bottom + 8 + h > window.innerHeight - 8 ? Math.max(8, a.top - 8 - h) : a.bottom + 8;
      const left = Math.min(window.innerWidth - w - 8, Math.max(8, a.right - w));
      setPos({ top, left });
    };
    // The page scrolling away closes it; scrolling inside the card or a dialog it opened doesn't.
    const onScroll = (e: Event) => {
      const t = e.target as Element | null;
      if (t instanceof Element && (card.current?.contains(t) || t.closest('[role="dialog"]'))) return;
      onClose();
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [anchor, onClose, data]);
  useEffect(() => {
    const down = (e: MouseEvent) => {
      const t = e.target as Node;
      if (card.current?.contains(t) || anchor.current?.contains(t)) return;
      // Clicks inside dialogs opened from the card (call picker, text box) don't close it.
      if ((t as Element).closest?.('[role="dialog"]')) return;
      onClose();
    };
    document.addEventListener("mousedown", down);
    return () => document.removeEventListener("mousedown", down);
  }, [anchor, onClose]);

  const agents = data?.agents ?? [];
  return createPortal(
    <div
      ref={card}
      style={pos ?? { top: -9999, left: -9999 }}
      className="fixed z-[170] w-[300px] rounded-2xl border border-line bg-white p-4 text-left text-ink shadow-[0_18px_50px_-14px_rgba(17,17,16,0.35)]"
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted/80">{agents.length > 1 ? "Listing agents" : "Listing agent"}</div>
          <div className="truncate text-xs text-muted">{street(listing.address)}</div>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="-mr-1 -mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted hover:bg-canvas hover:text-ink">
          <X size={14} />
        </button>
      </div>
      {data === undefined ? (
        <div className="space-y-2.5" aria-label="Loading">
          <div className="flex items-center gap-3">
            <span className="h-9 w-9 animate-pulse rounded-full bg-canvas" />
            <span className="h-3.5 flex-1 animate-pulse rounded bg-canvas" />
          </div>
          <div className="h-9 animate-pulse rounded-lg bg-canvas" />
        </div>
      ) : !agents.length ? (
        <p className="text-sm text-muted">{data ? "No listing agent on this listing." : "Couldn't look up the agent. Try again."}</p>
      ) : (
        <div className="divide-y divide-line [&>*]:py-3 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
          {agents.map((a) => (
            <AgentRow key={a.role} agent={a} listing={listing} />
          ))}
        </div>
      )}
    </div>,
    document.body,
  );
}
