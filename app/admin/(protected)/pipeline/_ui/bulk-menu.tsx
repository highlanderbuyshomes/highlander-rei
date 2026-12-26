"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { BulkPayload, BulkResult } from "./bulk-shared";

export type BulkOption = { value: string; label: string; group?: string };
export type BulkGroup = "Communications" | "Tag" | "Team" | "Actions";
export type BulkItem = {
  key: string;
  label: string;
  group: BulkGroup;
  icon: keyof typeof ICONS;
  /** What to ask before running: a text, an email, tags, one choice, or nothing. */
  form: "sms" | "email" | "tags" | "pick" | "confirm";
  /** Button text on the last step, e.g. "Send", "Add tags". */
  verb: string;
  options?: BulkOption[];
  loadOptions?: () => Promise<BulkOption[]>;
  /** Tags: allow typing a tag that doesn't exist yet. */
  allowNew?: boolean;
  danger?: boolean;
  /** Shown greyed out with this reason on hover. */
  disabled?: string;
  /** Opens something of its own (e.g. a call session) instead of a form step. */
  run?: () => void;
};

const ICONS = {
  phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />,
  sms: (
    <>
      <path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1Z" />
      <path d="M8 10h8M8 13h5" />
    </>
  ),
  email: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M16 12v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1" />
    </>
  ),
  tag: (
    <>
      <path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Z" />
      <circle cx="7.5" cy="7.5" r="1.5" />
    </>
  ),
  untag: (
    <>
      <path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Z" />
      <path d="m9 9 6 6M15 9l-6 6" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  status: (
    <>
      <path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3" />
      <path d="M18 3v4h-4M6 21v-4h4" />
    </>
  ),
  stage: (
    <>
      <rect x="3" y="4" width="5" height="16" rx="1.5" />
      <rect x="10" y="4" width="5" height="10" rx="1.5" />
      <rect x="17" y="4" width="4" height="6" rx="1.5" />
    </>
  ),
};

function Icon({ name, className = "h-5 w-5" }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {ICONS[name]}
    </svg>
  );
}

/** "Selected Action (12)" — opens the menu. */
export function SelectedActionButton({ count, onOpen, onClear }: { count: number; onOpen: () => void; onClear: () => void }) {
  return (
    <div className="flex shrink-0 items-center overflow-hidden rounded-lg bg-navy text-sm font-medium text-white">
      <button onClick={onOpen} className="flex h-9 items-center gap-2 pl-3 pr-2.5 hover:bg-navy-deep">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="m12 3 9 16H3Z" />
        </svg>
        <span className="whitespace-nowrap">
          <span className="max-sm:hidden">Selected </span>Action <span className="tabular-nums text-white/70">({count})</span>
        </span>
        <svg viewBox="0 0 24 24" className="h-4 w-4 text-white/70" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <button onClick={onClear} title="Clear selection" aria-label="Clear selection" className="grid h-9 w-9 place-items-center border-l border-white/15 text-white/70 hover:bg-navy-deep hover:text-white">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

/** Round checkbox used on cards, rows and column headers. `some` draws the partly-selected dash. */
export function Check({ on, some = false, onChange, label }: { on: boolean; some?: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on ? true : some ? "mixed" : false}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        onChange();
      }}
      className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-colors ${
        on || some ? "border-navy bg-navy text-white" : "border-line bg-white text-transparent hover:border-navy/50"
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
        {some && !on ? <path d="M6 12h12" /> : <path d="M5 12l5 5L20 7" />}
      </svg>
    </button>
  );
}

const GROUPS: BulkGroup[][] = [["Communications"], ["Tag", "Team"], ["Actions"]];

export function BulkMenu({
  items,
  count,
  noun,
  onRun,
  onClose,
  onDone,
}: {
  items: BulkItem[];
  count: number;
  /** "buyer" / "lead" */
  noun: string;
  onRun: (key: string, p: BulkPayload) => Promise<BulkResult>;
  onClose: () => void;
  /** After a run that changed anything. */
  onDone: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState("");
  const [item, setItem] = useState<BulkItem | null>(null);
  const [result, setResult] = useState<BulkResult | null>(null);

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  const needle = q.trim().toLowerCase();
  const match = (i: BulkItem) => !needle || i.label.toLowerCase().includes(needle) || i.group.toLowerCase().includes(needle);
  const people = `${count} ${noun}${count === 1 ? "" : "s"}`;

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      className={`m-auto overflow-hidden rounded-xl border border-line p-0 shadow-[0_24px_60px_-16px_rgba(17,17,16,0.3)] backdrop:bg-ink/30 w-[min(760px,calc(100vw-24px))]`}
    >
      {result ? (
        <Done result={result} item={item!} onClose={() => ref.current?.close()} />
      ) : item ? (
        <Step
          item={item}
          people={people}
          onBack={() => setItem(null)}
          onClose={() => ref.current?.close()}
          onRun={async (p) => {
            const r = await onRun(item.key, p);
            if (r.error) return r.error;
            setResult(r);
            if (r.done) onDone();
            return null;
          }}
        />
      ) : (
        <>
          <div className="flex items-center gap-2.5 border-b border-line p-3">
            <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-canvas/50 px-3 focus-within:border-navy/40 focus-within:bg-white">
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search actions" className="min-w-0 flex-1 bg-transparent text-base outline-none sm:text-sm" />
            </label>
            <span className="hidden shrink-0 text-sm text-muted sm:block">{people}</span>
            <CloseButton onClick={() => ref.current?.close()} />
          </div>
          <div className="grid max-h-[70dvh] overflow-y-auto sm:grid-cols-3">
            {GROUPS.map((col, ci) => {
              const sections = col.map((g) => ({ g, list: items.filter((i) => i.group === g && match(i)) })).filter((s) => s.list.length);
              if (!sections.length) return <div key={ci} className={ci === 2 ? "bg-canvas/70" : ""} />;
              return (
                <div key={ci} className={`space-y-4 p-4 ${ci === 2 ? "bg-canvas/70" : ""} ${ci > 0 ? "border-t border-line sm:border-l sm:border-t-0" : ""}`}>
                  {sections.map(({ g, list }) => (
                    <section key={g}>
                      <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">{g}</h3>
                      <ul className="space-y-0.5">
                        {list.map((i) => (
                          <li key={i.key}>
                            <button
                              onClick={() => {
                                if (!i.run) return setItem(i);
                                ref.current?.close();
                                i.run();
                              }}
                              disabled={!!i.disabled}
                              title={i.disabled}
                              className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                                i.danger ? "hover:bg-red-50" : "hover:bg-navy/[0.06]"
                              }`}
                            >
                              <span className={i.danger ? "text-red-500" : "text-navy"}>
                                <Icon name={i.icon} />
                              </span>
                              {i.label}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
              );
            })}
          </div>
        </>
      )}
    </dialog>
  );
}

/** The dialog's ✕: same size and feel as Back, centered in its circle. */
function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="Close" title="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-canvas hover:text-ink">
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
        <path d="M18 6 6 18M6 6l12 12" />
      </svg>
    </button>
  );
}

const input = "w-full rounded-lg border border-line bg-white px-3 py-2 text-base outline-none focus:border-navy/40 focus:ring-2 focus:ring-navy/15 sm:text-sm";

function Step({ item, people, onBack, onClose, onRun }: { item: BulkItem; people: string; onBack: () => void; onClose: () => void; onRun: (p: BulkPayload) => Promise<string | null> }) {
  const [message, setMessage] = useState("");
  const [subject, setSubject] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [value, setValue] = useState("");
  const [options, setOptions] = useState<BulkOption[] | null>(item.options ?? null);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!item.options && item.loadOptions) item.loadOptions().then(setOptions);
  }, [item]);

  const ready =
    item.form === "sms" ? !!message.trim() : item.form === "email" ? !!subject.trim() && !!message.trim() : item.form === "tags" ? tags.length > 0 : item.form === "pick" ? !!value : true;

  const insert = (target: "message" | "subject") => (target === "message" ? setMessage((m) => `${m}{first_name}`) : setSubject((s) => `${s}{first_name}`));

  const list = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return (options ?? []).filter((o) => !f || o.label.toLowerCase().includes(f));
  }, [options, filter]);
  const typed = filter.trim().toLowerCase();
  const canAdd = item.form === "tags" && item.allowNew && typed && !(options ?? []).some((o) => o.value.toLowerCase() === typed) && !tags.includes(typed);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!ready || busy) return;
        setBusy(true);
        setError(null);
        const err = await onRun({ message, subject, tags, value });
        setBusy(false);
        if (err) setError(err);
      }}
      className="flex max-h-[85dvh] flex-col"
    >
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <button type="button" onClick={onBack} aria-label="Back" className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-canvas hover:text-ink">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
        <span className={item.danger ? "text-red-500" : "text-navy"}>
          <Icon name={item.icon} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{item.label}</div>
          <div className="text-xs text-muted">{people}</div>
        </div>
        <CloseButton onClick={onClose} />
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
        {item.form === "email" && (
          <div className="flex gap-2">
            <input autoFocus value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" className={input} />
          </div>
        )}
        {(item.form === "sms" || item.form === "email") && (
          <>
            <textarea
              autoFocus={item.form === "sms"}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={item.form === "email" ? 9 : 5}
              placeholder={item.form === "sms" ? "Hi {first_name}, …" : "Message"}
              className={`${input} resize-y`}
            />
            <div className="flex items-center gap-2 text-xs text-muted">
              <button type="button" onClick={() => insert("message")} className="rounded-full bg-canvas px-2.5 py-1 font-medium text-navy ring-1 ring-line hover:bg-navy/5">
                + First name
              </button>
              {item.form === "sms" && <span className="ml-auto tabular-nums">{message.length} / 160</span>}
            </div>
          </>
        )}

        {(item.form === "tags" || item.form === "pick") && (
          <>
            {item.form === "tags" && tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {tags.map((t) => (
                  <button key={t} type="button" onClick={() => setTags((x) => x.filter((y) => y !== t))} className="flex items-center gap-1 rounded-full border border-navy/30 bg-navy/[0.06] px-2.5 py-1 text-xs font-medium text-navy">
                    {t}
                    <span aria-hidden>×</span>
                  </button>
                ))}
              </div>
            )}
            {(options?.length ?? 0) > 8 || item.form === "tags" ? (
              <input
                autoFocus
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && canAdd) {
                    e.preventDefault();
                    setTags((x) => [...x, typed]);
                    setFilter("");
                  }
                }}
                placeholder={item.form === "tags" ? (item.allowNew ? "Search or type a new tag" : "Search tags") : "Search"}
                className={input}
              />
            ) : null}
            <ul className="max-h-72 divide-y divide-line/70 overflow-y-auto rounded-xl border border-line">
              {canAdd && (
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setTags((x) => [...x, typed]);
                      setFilter("");
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-medium text-navy hover:bg-canvas"
                  >
                    <Icon name="plus" className="h-4 w-4" />
                    Create “{typed}”
                  </button>
                </li>
              )}
              {options === null && <li className="px-3 py-6 text-center text-sm text-muted">Loading…</li>}
              {options !== null && !list.length && !canAdd && <li className="px-3 py-6 text-center text-sm text-muted">Nothing found</li>}
              {list.map((o, i) => {
                const on = item.form === "tags" ? tags.includes(o.value) : value === o.value;
                const head = o.group && o.group !== list[i - 1]?.group;
                return (
                  <li key={o.value}>
                    {head && <div className="bg-canvas/70 px-3 py-1 text-xs font-medium text-muted">{o.group}</div>}
                    <button
                      type="button"
                      onClick={() => (item.form === "tags" ? setTags((x) => (on ? x.filter((y) => y !== o.value) : [...x, o.value])) : setValue(o.value))}
                      className={`flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm ${on ? "bg-navy/[0.05] font-medium" : "hover:bg-canvas"}`}
                    >
                      <span className={`grid h-4 w-4 shrink-0 place-items-center border ${item.form === "tags" ? "rounded" : "rounded-full"} ${on ? "border-navy bg-navy text-white" : "border-line"}`}>
                        {on && (
                          <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round">
                            <path d="M5 12l5 5L20 7" />
                          </svg>
                        )}
                      </span>
                      {o.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {item.form === "confirm" && <p className="text-sm text-muted">This runs for {people}.</p>}
        {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-line bg-canvas/50 px-4 py-3">
        <button type="button" onClick={onBack} className="rounded-lg px-3 py-2 text-sm font-medium text-muted hover:text-ink">
          Back
        </button>
        <button
          disabled={!ready || busy}
          className={`inline-flex h-9 items-center rounded-lg px-3.5 text-sm font-medium text-white disabled:opacity-40 ${item.danger ? "bg-red-600 hover:bg-red-700" : "bg-navy hover:bg-navy-deep"}`}
        >
          {busy ? "Working…" : `${item.verb} · ${people}`}
        </button>
      </div>
    </form>
  );
}

function Done({ result, item, onClose }: { result: BulkResult; item: BulkItem; onClose: () => void }) {
  return (
    <div className="space-y-4 p-6">
      <div className="flex items-center gap-3">
        <span className={`grid h-10 w-10 place-items-center rounded-full ${result.failed.length ? "bg-amber-50 text-amber-600" : "bg-teal-50 text-teal-600"}`}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
            {result.failed.length ? <path d="M12 8v5M12 16.5v.5" /> : <path d="M5 12l5 5L20 7" />}
          </svg>
        </span>
        <div>
          <div className="font-semibold">{item.label}</div>
          <div className="text-sm text-muted">
            {result.done} done{result.failed.length ? ` · ${result.failed.length} failed` : ""}
          </div>
        </div>
      </div>
      {result.failed.length > 0 && (
        <ul className="max-h-60 divide-y divide-line/70 overflow-y-auto rounded-xl border border-line text-sm">
          {result.failed.map((f, i) => (
            <li key={i} className="px-3 py-2">
              <span className="font-medium">{f.name}</span>
              <span className="text-muted"> — {f.error}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex justify-end">
        <button onClick={onClose} className="inline-flex h-9 items-center rounded-lg bg-navy px-3.5 text-sm font-medium text-white hover:bg-navy-deep">
          Done
        </button>
      </div>
    </div>
  );
}
