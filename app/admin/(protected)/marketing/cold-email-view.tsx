"use client";

// Cold emails for Steven Culebro / eXp Realty. Look follows THC's marketing page; its deal blasts are not copied.
import { useMemo, useState, useTransition } from "react";
import type { ColdBoard, ColdContact, ColdEmailLog } from "@/lib/hub/cold-email";
import { sendColdEmailAction, type SendResult } from "./actions";
import { btnPrimary, btnSecondary, card, cardTitle, chip, pill } from "../_ui/look";

const MAX = 200;
const label = "text-xs font-medium text-muted";
const field = "mt-1 w-full rounded-lg border border-line px-3 py-2 text-base outline-none focus:border-navy/40 focus:ring-2 focus:ring-navy/15 sm:text-sm";
const BOARDS: [ColdBoard, string, string][] = [
  ["sellers", "Sellers", "sellers"],
  ["buyers", "Buyers", "buyers"],
];

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Phoenix" });

export function ColdEmailView({ contacts, recent, connected }: { contacts: Record<ColdBoard, ColdContact[]>; recent: ColdEmailLog[]; connected: boolean }) {
  const [board, setBoard] = useState<ColdBoard>("sellers");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("Hi {first_name},\n\n");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [sending, startSend] = useTransition();
  const [result, setResult] = useState<SendResult | null>(null);

  const list = contacts[board];
  const byId = useMemo(() => new Map([...contacts.sellers, ...contacts.buyers].map((c) => [c.id, c])), [contacts]);
  const needle = q.trim().toLowerCase();
  const shown = needle ? list.filter((c) => `${c.name} ${c.email ?? ""}`.toLowerCase().includes(needle)) : list;
  const shownWithEmail = shown.filter((c) => c.email);
  const allShownPicked = shownWithEmail.length > 0 && shownWithEmail.every((c) => picked.has(c.id));
  const noun = BOARDS.find((b) => b[0] === board)![2];
  const over = picked.size > MAX;
  const ready = connected && picked.size > 0 && !over && subject.trim() && body.trim();
  const sample = list.find((c) => picked.has(c.id))?.firstName || "Sam";

  const switchBoard = (b: ColdBoard) => {
    setBoard(b);
    setPicked(new Set());
    setConfirming(false);
    setResult(null);
  };
  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const toggleAll = () =>
    setPicked((s) => {
      const n = new Set(s);
      for (const c of shownWithEmail) {
        if (allShownPicked) n.delete(c.id);
        else n.add(c.id);
      }
      return n;
    });
  const send = () =>
    startSend(async () => {
      setConfirming(false);
      setResult(null);
      const r = await sendColdEmailAction({ board, contactIds: [...picked], subject, body });
      setResult(r);
      // Keep only who can still be sent to (GHL errors and the time-limit remainder); sent and skipped drop out.
      if (r.ok) setPicked(new Set(r.failed.filter((f) => f.status !== "skipped").map((f) => f.id)));
    });

  return (
    <div className="space-y-4">
      {!connected && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          GHL isn&apos;t connected, so emails can&apos;t be sent yet. Add GHL_API_TOKEN and GHL_LOCATION_ID in Vercel.
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className={`${card} p-4 sm:p-5`}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className={cardTitle}>Write</h2>
            <div className="ml-auto flex gap-1.5" role="group" aria-label="Send to">
              {BOARDS.map(([key, text]) => (
                <button key={key} onClick={() => switchBoard(key)} aria-pressed={board === key} className={chip(board === key)}>
                  {text}
                </button>
              ))}
            </div>
          </div>
          <label className="mt-4 block">
            <span className={label}>Subject</span>
            <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} placeholder="Quick question about your property" className={field} />
          </label>
          <label className="mt-3 block">
            <span className={label}>Message</span>
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={10} className={`${field} resize-y leading-relaxed`} />
          </label>
          <button
            type="button"
            onClick={() => setBody((b) => `${b}{first_name}`)}
            title="Fills in each person's first name"
            className="mt-2 inline-flex h-7 items-center gap-1 rounded-full border border-line px-2.5 text-xs font-medium text-muted transition-colors hover:border-navy/30 hover:text-navy"
          >
            + First name
          </button>
          {subject.trim() && body.trim() && (
            <div className="mt-4 rounded-lg border border-line bg-canvas/60 p-3 text-sm">
              <div className={label}>Preview</div>
              <div className="mt-1 font-medium">{subject.replace(/\{\s*first_name\s*\}/gi, sample)}</div>
              <p className="mt-1 whitespace-pre-wrap break-words text-ink/80">{body.trim().replace(/\{\s*first_name\s*\}/gi, sample)}</p>
            </div>
          )}
        </section>

        <section className={`${card} flex min-h-[420px] flex-col overflow-hidden`}>
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
            <h2 className={cardTitle}>Recipients</h2>
            <span className={`text-sm ${over ? "font-medium text-red-600" : "text-muted"}`}>
              {picked.size} picked{over ? ` (max ${MAX})` : ""}
            </span>
            <div className="relative ml-auto w-full sm:w-56">
              <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" aria-hidden>
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${noun}`} aria-label="Search recipients" className="h-9 w-full rounded-lg border border-line pl-9 pr-3 text-base outline-none focus:border-navy/40 focus:ring-2 focus:ring-navy/15 sm:text-sm" />
            </div>
          </div>
          <label className="flex items-center gap-2.5 border-b border-line bg-canvas/50 px-4 py-2 text-sm">
            <input type="checkbox" checked={allShownPicked} onChange={toggleAll} disabled={!shownWithEmail.length} className="h-4 w-4" />
            <span>
              Select all{needle ? " shown" : ""} with an email ({shownWithEmail.length})
            </span>
          </label>
          {shown.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted">{list.length ? "No one matches." : `No ${noun} on the board yet.`}</p>
          ) : (
            <ul className="max-h-[440px] flex-1 divide-y divide-line overflow-y-auto">
              {shown.map((c) => (
                <li key={c.id}>
                  <label className={`flex items-center gap-2.5 px-4 py-2 text-sm ${c.email ? "cursor-pointer hover:bg-canvas/60" : "opacity-60"}`}>
                    <input type="checkbox" checked={picked.has(c.id)} onChange={() => toggle(c.id)} disabled={!c.email && !picked.has(c.id)} className="h-4 w-4" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{c.name || "No name"}</span>
                      <span className="block truncate text-xs text-muted">{c.email ?? "No email"}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-auto border-t border-line px-4 py-3">
            {confirming ? (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="mr-auto">
                  Send to <b>{picked.size}</b> {picked.size === 1 ? noun.replace(/s$/, "") : noun}?
                </span>
                <button onClick={() => setConfirming(false)} className={btnSecondary}>
                  Cancel
                </button>
                <button onClick={send} className={btnPrimary}>
                  Yes, send
                </button>
              </div>
            ) : (
              <button onClick={() => setConfirming(true)} disabled={!ready || sending} className={`${btnPrimary} h-10 w-full`}>
                {sending ? `Sending to ${picked.size}…` : `Send to ${picked.size} ${noun}`}
              </button>
            )}
            {result && !result.ok && <p className="mt-2 text-sm text-red-600">{result.error}</p>}
            {result?.ok && (
              <div className="mt-2 text-sm">
                <p className="text-teal-700">
                  Sent {result.sent}.{result.failed.length ? ` ${result.failed.length} not sent:` : ""}
                </p>
                {result.failed.some((f) => f.status === "not_sent") && (
                  <p className="mt-1 text-amber-700">Stopped at the time limit. The rest are still picked: press Send again.</p>
                )}
                {result.failed.length > 0 && (
                  <ul className="mt-1 max-h-32 overflow-y-auto text-xs text-muted">
                    {result.failed.map((f) => (
                      <li key={f.id}>
                        {byId.get(f.id)?.name || f.id}: {f.error}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      <section className={`${card} overflow-hidden`}>
        <div className="border-b border-line px-4 py-3">
          <h2 className={cardTitle}>Recent sends</h2>
        </div>
        {recent.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted">Nothing sent yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {recent.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-sm">
                <span className="w-28 shrink-0 text-muted">{when(r.sentAt)}</span>
                <span className="min-w-0 flex-1 basis-48">
                  <span className="block truncate font-medium">{byId.get(r.contactId)?.name || r.contactId}</span>
                  <span className="block truncate text-xs text-muted">{r.subject}</span>
                </span>
                <span className="text-xs capitalize text-muted">{r.board}</span>
                <span
                  title={r.error ?? undefined}
                  className={`capitalize ${pill(r.status === "sent" ? "green" : r.status === "skipped" ? "gray" : "red")}`}
                >
                  {r.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
