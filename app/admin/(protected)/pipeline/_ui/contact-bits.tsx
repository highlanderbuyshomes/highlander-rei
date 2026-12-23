"use client";

import { useEffect, useState, useTransition } from "react";
import type { GhlNote } from "@/lib/hub/ghl";
import { addOpportunityNote, ghlTagOptions, loadGhlNotes } from "./actions";
import { tagName } from "./tag-search";

type TagResult = { tags?: string[]; error?: string };

/**
 * A contact's tags with add and remove. Changes save to GHL first and the list
 * then shows what that system answered, so the two never drift.
 */
export function TagEditor({
  tags,
  onSet,
  removable = true,
  suggest = "ghl",
  known = [],
  picked = [],
  onPick,
  noun = "tag",
}: {
  tags: string[];
  /** Saves one tag on (true) or off; returns the full list after. */
  onSet: (tag: string, on: boolean) => Promise<TagResult>;
  removable?: boolean;
  /** Where suggestions come from: every tag in GHL, or just `known`. */
  suggest?: "ghl" | "known";
  known?: string[];
  /** Tags the list is filtered by (shown filled). */
  picked?: string[];
  /** Tapping a tag, e.g. to filter the list by it. */
  onPick?: (tag: string) => void;
  /** What one of these is called on the add button. */
  noun?: string;
}) {
  // Shown until the server's copy catches up with the edit.
  const base = tags.join("|");
  const [edit, setEdit] = useState<{ base: string; tags: string[] } | null>(null);
  const shown = edit && edit.base === base ? edit.tags : tags;
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState("");
  const [options, setOptions] = useState<string[] | null>(suggest === "known" ? known : null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  function openAdd() {
    setAdding(true);
    if (suggest === "ghl" && options === null) ghlTagOptions().then((o) => setOptions([...new Set([...o, ...known])].sort()));
  }

  function set(tag: string, on: boolean) {
    const t = tag.trim().toLowerCase();
    if (!t || (on && shown.includes(t))) return;
    setError(null);
    setEdit({ base, tags: on ? [...shown, t] : shown.filter((x) => x !== t) });
    setQ("");
    start(async () => {
      const res = await onSet(t, on);
      if (res.error) {
        setEdit(null);
        setError(res.error);
      } else if (res.tags) setEdit({ base, tags: res.tags });
    });
  }

  const query = q.trim().toLowerCase();
  const matches = (options ?? []).filter((t) => !shown.includes(t) && t.includes(query)).slice(0, 6);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-1">
        {shown.map((t) => (
          <span
            key={t}
            className={`flex items-center rounded-full text-[11px] font-medium ring-1 ring-inset ${
              picked.includes(t) ? "bg-navy/[0.08] font-medium text-navy ring-navy/30" : "bg-navy/5 text-navy ring-navy/15"
            }`}
          >
            <button onClick={() => onPick?.(t)} title={onPick ? `Search ${tagName(t)}` : undefined} className={`py-0.5 pl-2 ${removable ? "pr-0.5" : "pr-2"}`}>
              {tagName(t)}
            </button>
            {removable && (
              <button onClick={() => set(t, false)} disabled={busy} aria-label={`Remove ${t}`} className="py-0.5 pl-0.5 pr-1.5 opacity-50 hover:opacity-100">
                ×
              </button>
            )}
          </span>
        ))}
        {!adding && (
          <button onClick={openAdd} className="rounded-full px-2 py-0.5 text-[11px] font-medium text-muted ring-1 ring-inset ring-line hover:text-ink">
            + {noun[0].toUpperCase() + noun.slice(1)}
          </button>
        )}
      </div>
      {adding && (
        <div className="relative mt-1.5">
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && query) set(matches.find((m) => m === query) ?? matches[0] ?? query, true);
              if (e.key === "Escape") setAdding(false);
            }}
            onBlur={() => setTimeout(() => setAdding(false), 150)}
            placeholder={`Add ${/^[aeiou]/.test(noun) ? "an" : "a"} ${noun}`}
            className="w-full rounded-md border border-line px-2 py-1.5 text-[16px] outline-none focus:border-navy/50 md:text-sm"
          />
          {(matches.length > 0 || query) && (
            <ul className="absolute inset-x-0 z-10 mt-1 max-h-48 overflow-y-auto rounded-lg border border-line bg-white py-1 text-sm shadow-lg">
              {matches.map((t) => (
                <li key={t}>
                  <button onMouseDown={(e) => e.preventDefault()} onClick={() => set(t, true)} className="w-full px-3 py-1.5 text-left hover:bg-canvas">
                    {tagName(t)}
                  </button>
                </li>
              ))}
              {query && !matches.includes(query) && !shown.includes(query) && (
                <li>
                  <button onMouseDown={(e) => e.preventDefault()} onClick={() => set(query, true)} className="w-full px-3 py-1.5 text-left text-navy hover:bg-canvas">
                    New tag “{query}”
                  </button>
                </li>
              )}
            </ul>
          )}
        </div>
      )}
      {error && <div className="mt-1 text-xs text-red-600">{error}</div>}
    </div>
  );
}

/** The contact's GHL notes, newest first, with a box to add one. */
export function GhlNotes({ contactId, now }: { contactId: string; now: number }) {
  const [notes, setNotes] = useState<GhlNote[] | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, start] = useTransition();

  useEffect(() => {
    let live = true;
    loadGhlNotes(contactId).then((res) => {
      if (!live) return;
      if (res.error) setError(res.error);
      setNotes(res.notes ?? []);
    });
    return () => {
      live = false;
    };
  }, [contactId]);

  function save() {
    const body = draft.trim();
    if (!body || saving) return;
    setError(null);
    start(async () => {
      const res = await addOpportunityNote(contactId, body);
      if (res.error || !res.note) return setError(res.error ?? "Couldn't save the note");
      setNotes((n) => [res.note!, ...(n ?? [])]);
      setDraft("");
    });
  }

  const day = (t: number) =>
    new Date(t).toLocaleDateString([], { month: "short", day: "numeric", year: new Date(t).getFullYear() === new Date(now).getFullYear() ? undefined : "numeric" });

  return (
    <div>
      <div className="flex items-end gap-1.5">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) save();
          }}
          rows={1}
          placeholder="Add a note · @name to notify"
          className="max-h-32 min-h-[34px] flex-1 resize-none rounded-md border border-line px-2 py-1.5 text-[16px] outline-none [field-sizing:content] focus:border-navy/50 md:text-sm"
        />
        <button onClick={save} disabled={saving || !draft.trim()} className="inline-flex h-8 items-center rounded-lg bg-navy px-3 text-xs font-medium text-white hover:bg-navy-deep disabled:opacity-40">
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
      {error && <div className="mt-1 text-xs text-red-600">{error}</div>}
      <ul className="mt-2 space-y-1.5">
        {notes === null && <li className="text-xs text-muted">Loading…</li>}
        {notes?.map((n) => (
          <li key={n.id} className="rounded-lg bg-[#FFF9DB] px-2.5 py-1.5 text-sm">
            <div className="whitespace-pre-line [overflow-wrap:anywhere]">{n.body}</div>
            <div className="mt-0.5 text-[10px] text-muted">{day(n.at)}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
