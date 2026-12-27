"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { ListingAgent, ListingExtras } from "@/lib/search/listing-extras";
import { agentFirstText } from "@/lib/search/agent-text";
import { CallChooserHost, fmtNumber, useCallPicker } from "../pipeline/_ui/call-chooser";
import { addAgentLead, senderFirstName, textAgent, type AgentLeadInput } from "./agent-lead";

export type ReachListing = { id: string; address: string; mlsNumber: string };

const digits = (p: string) => p.replace(/[^\d+]/g, "");
const leadInput = (a: ListingAgent, l: ReachListing) => ({ name: a.name, phone: a.phone, email: a.email, office: a.office, listing: { address: l.address, mlsNumber: l.mlsNumber } });
const outcome = (r: { ok: true; created: boolean } | { error: string }, done: string) =>
  "error" in r ? `Couldn't: ${r.error}` : `${done}${r.created ? " · added to Agent Outreach" : " · in Agent Outreach"}`;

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

function Modal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return createPortal(
    <>
      <div className="fixed inset-0 z-[180] bg-ink/30" onClick={onClose} />
      <div role="dialog" className="fixed left-1/2 top-1/2 z-[181] w-[min(420px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-5 text-left text-ink shadow-[0_24px_60px_-16px_rgba(17,17,16,0.35)]">
        {children}
      </div>
    </>,
    document.body,
  );
}

/** Text an agent: the opening message filled in, editable, sent from the GHL number. */
function TextComposer({ agent, listing, onClose, onSent }: { agent: ListingAgent; listing: ReachListing; onClose: () => void; onSent: (msg: string) => void }) {
  const [msg, setMsg] = useState(() => agentFirstText(agent.name, listing.address, "Steven"));
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    void sender().then((name) => !touched && setMsg(agentFirstText(agent.name, listing.address, name)));
  }, [agent.name, listing.address, touched]);
  const send = async () => {
    setBusy(true);
    setErr("");
    const r = await textAgent(leadInput(agent, listing), msg);
    setBusy(false);
    if ("error" in r) setErr(r.error);
    else onSent(outcome(r, "Text sent"));
  };
  return (
    <Modal onClose={onClose}>
      <div className="mb-3">
        <div className="text-base font-semibold">Text {agent.name}</div>
        <div className="text-sm tabular-nums text-muted">
          {fmtNumber(agent.phone)} · {listing.address.split(",")[0]}
        </div>
      </div>
      <textarea
        value={msg}
        onChange={(e) => {
          setTouched(true);
          setMsg(e.target.value);
        }}
        rows={4}
        className="w-full resize-none rounded-xl border border-line px-3 py-2 text-sm leading-relaxed outline-none focus:border-navy/50"
      />
      {err && <p className="mt-1 text-xs text-red-600">{err}</p>}
      <div className="mt-3 flex items-center justify-between gap-2">
        <a href={`sms:${digits(agent.phone ?? "")}?&body=${encodeURIComponent(msg)}`} onClick={() => void addAgentLead({ ...leadInput(agent, listing), how: "Texted" })} className="text-xs font-medium text-muted hover:text-navy">
          Send from my phone instead
        </a>
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm font-medium text-muted hover:text-ink">
            Cancel
          </button>
          <button type="button" onClick={() => void send()} disabled={busy || !msg.trim()} className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navy/90 disabled:opacity-50">
            {busy ? "Sending…" : "Send"}
          </button>
        </div>
      </div>
      <p className="mt-2 text-[11px] text-muted">Goes out from the GHL number and shows in the Inbox.</p>
    </Modal>
  );
}

/** Call / Text / Email for one agent. Reaching them makes them an Agent Outreach lead. */
export function AgentButtons({ agent, listing, btn, showEmail = true }: { agent: ListingAgent; listing: ReachListing; btn: string; showEmail?: boolean }) {
  const pick = useCallPicker();
  const [texting, setTexting] = useState(false);
  const [status, setStatus] = useState("");
  const reached = (how: AgentLeadInput["how"]) => {
    setStatus("Adding to Agent Outreach…");
    void addAgentLead({ ...leadInput(agent, listing), how }).then((r) => setStatus(outcome(r, how)));
  };
  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        {agent.phone && (
          <>
            <a
              href={`tel:${digits(agent.phone)}`}
              onClick={(e) => {
                reached("Called");
                if (!pick) return;
                e.preventDefault();
                pick({ phone: agent.phone, name: agent.name, href: `tel:${digits(agent.phone!)}` });
              }}
              className={btn}
            >
              Call
            </a>
            <button type="button" onClick={() => setTexting(true)} className={btn}>
              Text
            </button>
          </>
        )}
        {showEmail && agent.email && (
          <a href={`mailto:${agent.email}`} onClick={() => reached("Emailed")} className={btn}>
            Email
          </a>
        )}
      </div>
      {status && <div className={`mt-1 text-[11px] ${status.startsWith("Couldn't") ? "text-red-600" : "text-emerald-700"}`}>{status}</div>}
      {texting && (
        <TextComposer
          agent={agent}
          listing={listing}
          onClose={() => setTexting(false)}
          onSent={(s) => {
            setTexting(false);
            setStatus(s);
          }}
        />
      )}
    </>
  );
}

/** Call / Text beside "Submit an Offer" in the Deal Intelligence table: looks up the listing agents on click. */
export function RowReach({ listing }: { listing: ReachListing }) {
  return (
    <CallChooserHost>
      <RowReachInner listing={listing} />
    </CallChooserHost>
  );
}

function RowReachInner({ listing }: { listing: ReachListing }) {
  const pick = useCallPicker();
  const [want, setWant] = useState<"call" | "text" | null>(null);
  const [agents, setAgents] = useState<ListingAgent[] | null>(null);
  const [texting, setTexting] = useState<ListingAgent | null>(null);
  const [status, setStatus] = useState("");

  const act = (a: ListingAgent, how: "call" | "text") => {
    setWant(null);
    if (how === "text") return setTexting(a);
    void addAgentLead({ ...leadInput(a, listing), how: "Called" }).then((r) => setStatus(outcome(r, "Called")));
    if (pick) pick({ phone: a.phone, name: a.name, href: `tel:${digits(a.phone!)}` });
    else window.location.href = `tel:${digits(a.phone!)}`;
  };
  const start = async (how: "call" | "text") => {
    setStatus("");
    const data = await loadAgents(listing.id);
    const withPhone = (data?.agents ?? []).filter((a) => a.phone);
    if (!withPhone.length) return setStatus(data ? "No agent phone on this listing" : "Couldn't look up the agent");
    if (withPhone.length === 1) return act(withPhone[0], how);
    setAgents(withPhone);
    setWant(how);
  };

  return (
    <>
      <span className="grid grid-cols-2 gap-1">
        <button type="button" className="min-w-0!" onClick={() => void start("call")} title="Call the listing agent">
          Call
        </button>
        <button type="button" className="min-w-0!" onClick={() => void start("text")} title="Text the listing agent">
          Text
        </button>
      </span>
      {status && <small className={status.startsWith("Couldn't") || status.startsWith("No ") ? "text-red-600" : "text-emerald-700"}>{status}</small>}
      {want && agents && (
        <Modal onClose={() => setWant(null)}>
          <div className="mb-3 text-base font-semibold">{want === "call" ? "Call" : "Text"} which agent?</div>
          <div className="space-y-2">
            {agents.map((a) => (
              <button key={a.role} type="button" onClick={() => act(a, want)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-line px-4 py-3 text-left hover:border-navy/40 hover:bg-navy/[0.03]">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{a.name}</span>
                  <span className="block truncate text-xs text-muted">{[a.role, a.office].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="shrink-0 text-xs tabular-nums text-muted">{fmtNumber(a.phone)}</span>
              </button>
            ))}
          </div>
        </Modal>
      )}
      {texting && (
        <TextComposer
          agent={texting}
          listing={listing}
          onClose={() => setTexting(null)}
          onSent={(s) => {
            setTexting(null);
            setStatus(s);
          }}
        />
      )}
    </>
  );
}
