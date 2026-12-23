"use client";

// The three places a call list comes from: a pipeline board, an uploaded CSV, or GHL contacts by tag. Each one
// is a toolbar row of dropdowns (Dashboard "Everyone" picker look) with the session controls (`tools`) at the end.
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { BOARDS, boardOf, type BoardKey } from "@/lib/hub/boards";
import { phone as fmtPhone } from "@/lib/hub/format";
import {
  COLUMN_FIELDS,
  FIELD_LABELS,
  matchColumns,
  parseCsv,
  rowContact,
  rowsFromCsv,
  sourceKey,
  type ColumnMap,
  type DialContact,
  type ListInfo,
  type SmartList,
  type TagRule,
} from "@/lib/hub/dialer";
import { btnDanger, btnPrimary, btnSecondary, card, field, fieldLabel, th } from "../../_ui/look";
import { GhlNotice } from "../../pipeline/_ui/ghl-notice";
import { deleteSmartList, deleteUploadedList, loadGhlTags, loadPipelineSource, loadUploadedList, saveSmartList, saveUploadedList, searchGhlByTags } from "../actions";
import { Menu, TagPicker } from "./bits";

export type Candidate = { contacts: DialContact[]; label: string; sourceKey: string; note?: string };
type Report = (c: Candidate | null) => void;
type Fail = (text: string) => void;

const failed = (e: unknown) => (e instanceof Error ? e.message : "Couldn't reach the server");
const toolbar = "flex flex-wrap items-center gap-2";
/** Session controls (skip window, Start dialing): end of the row on desktop, their own line on phones. */
const toolsSlot = "flex items-center gap-2 max-sm:w-full sm:ml-auto";

// ---------------------------------------------------------------------------------------------------------

export type PipelineSeed = { board: BoardKey; stages: { id: string; name: string }[]; contacts: DialContact[]; picked?: string[] };

export function PipelinePanel({ seed, onLoaded, onError, tools }: { seed?: PipelineSeed; onLoaded: Report; onError: Fail; tools: React.ReactNode }) {
  const [board, setBoard] = useState<BoardKey>(seed?.board ?? "sellers");
  const [data, setData] = useState<{ board: BoardKey; stages: { id: string; name: string }[]; contacts: DialContact[] } | null>(seed ?? null);
  const [picked, setPicked] = useState<string[]>(seed?.picked ?? []);
  const [, start] = useTransition();

  useEffect(() => {
    if (data?.board === board) return;
    start(async () => {
      const r = await loadPipelineSource(board).catch((e) => ({ error: failed(e) }));
      if ("error" in r) {
        onError(r.error);
        setData({ board, stages: [], contacts: [] });
      } else setData({ board, ...r });
    });
  }, [board, data?.board, onError]);

  const ready = data?.board === board ? data : null;
  useEffect(() => {
    if (!ready) return onLoaded(null);
    const contacts = picked.length ? ready.contacts.filter((c) => c.stageId && picked.includes(c.stageId)) : ready.contacts;
    const names = ready.stages.filter((s) => picked.includes(s.id)).map((s) => s.name);
    onLoaded({ contacts, label: [boardOf(board).label, names.length ? names.join(", ") : "All stages"].join(" · "), sourceKey: sourceKey.pipeline(board, picked) });
  }, [ready, picked, board, onLoaded]);

  const stages = ready?.stages ?? [];
  const names = stages.filter((s) => picked.includes(s.id)).map((s) => s.name);
  return (
    <div className={toolbar}>
      <Menu
        icon="board"
        title="Board"
        label={boardOf(board).label}
        value={[board]}
        options={BOARDS.map((b) => ({ value: b.key, label: b.label }))}
        onChange={([b]) => {
          setBoard(b as BoardKey);
          setPicked([]);
        }}
      />
      {stages.length > 0 && (
        <Menu
          icon="stages"
          title="Stages"
          label={!names.length ? "All stages" : names.length === 1 ? names[0] : `${names.length} stages`}
          value={picked.length ? picked : ["all"]}
          multi
          options={[{ value: "all", label: "All stages" }, ...stages.map((s) => ({ value: s.id, label: s.name }))]}
          onChange={(v) => {
            // "All stages" clears the picks; picking a stage drops "All stages".
            const allNow = v.includes("all") && picked.length > 0;
            setPicked(allNow ? [] : v.filter((x) => x !== "all"));
          }}
        />
      )}
      <div className={toolsSlot}>{tools}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------

export type UploadSeed = { fileName: string; text: string };

export function UploadPanel({ lists: initialLists, seed, onLoaded, onError, tools }: { lists: ListInfo[]; seed?: UploadSeed; onLoaded: Report; onError: Fail; tools: React.ReactNode }) {
  const [lists, setLists] = useState(initialLists);
  const [picked, setPicked] = useState<string | null>(null);
  const [file, setFile] = useState<{ name: string; rows: string[][]; map: ColumnMap; listName: string } | null>(() => (seed ? fromText(seed.fileName, seed.text) : null));
  const [busy, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const parsed = useMemo(() => (file ? rowsFromCsv(file.rows, file.map) : null), [file]);

  function fromText(name: string, text: string) {
    const rows = parseCsv(text);
    return { name, rows, map: matchColumns(rows[0] ?? []), listName: name.replace(/\.csv$/i, "") };
  }

  async function choose(f: File | undefined) {
    if (!f) return;
    if (f.size > 5_000_000) return onError("That file is over 5 MB");
    const next = fromText(f.name, await f.text());
    if (next.rows.length < 2) return onError("That file has no rows");
    setFile(next);
    setPicked(null);
    onLoaded(null);
  }

  function open(id: string) {
    const l = lists.find((x) => x.id === id);
    if (!l) return;
    setPicked(l.id);
    setFile(null);
    onLoaded(null);
    start(async () => {
      const r = await loadUploadedList(l.id).catch((e) => ({ error: failed(e) }));
      if ("error" in r) return onError(r.error);
      onLoaded({ contacts: r.contacts, label: l.name, sourceKey: sourceKey.list(l.id) });
    });
  }

  function save() {
    if (!file || !parsed?.rows.length) return;
    start(async () => {
      const r = await saveUploadedList(file.listName, parsed.rows).catch((e) => ({ error: failed(e) }));
      if ("error" in r) return onError(r.error);
      setLists((ls) => [r.list, ...ls].slice(0, 20));
      setPicked(r.list.id);
      setFile(null);
      onLoaded({ contacts: parsed.rows.map((row, i) => rowContact(r.list.id, row, i)), label: r.list.name, sourceKey: sourceKey.list(r.list.id) });
    });
  }

  function remove(id: string) {
    start(async () => {
      const r = await deleteUploadedList(id).catch((e) => ({ error: failed(e) }));
      if ("error" in r) return onError(r.error);
      setLists((ls) => ls.filter((l) => l.id !== id));
      if (picked === id) {
        setPicked(null);
        onLoaded(null);
      }
    });
  }

  const current = lists.find((l) => l.id === picked);
  return (
    <div className="flex flex-col gap-4">
      <div className={toolbar}>
        <Menu
          icon="list"
          title="List"
          label={file ? file.name : (current?.name ?? (lists.length ? "Pick a list" : "No lists yet"))}
          value={picked ? [picked] : []}
          options={lists.map((l) => ({ value: l.id, label: l.name }))}
          onChange={([id]) => open(id)}
          actions={current ? [{ label: `Delete “${current.name}”`, run: () => remove(current.id) }] : []}
        />
        <button type="button" className={btnSecondary} onClick={() => input.current?.click()}>
          Upload CSV
        </button>
        <input ref={input} type="file" accept=".csv,text/csv" className="sr-only" tabIndex={-1} onChange={(e) => choose(e.target.files?.[0])} />
        {!file && <div className={toolsSlot}>{tools}</div>}
      </div>

      {file && parsed && (
        <section className={`${card} grid lg:grid-cols-[340px_minmax(0,1fr)]`} aria-label="New list">
          <div className="flex flex-col gap-3 border-line p-4 max-lg:border-b lg:border-r">
            <div className="text-sm">
              <span className="font-semibold text-ink">{parsed.rows.length.toLocaleString()} contacts</span>
              {(parsed.noPhone > 0 || parsed.dupes > 0 || parsed.truncated > 0) && (
                <span className="text-muted">
                  {parsed.noPhone > 0 && ` · ${parsed.noPhone} no valid phone`}
                  {parsed.dupes > 0 && ` · ${parsed.dupes} duplicate${parsed.dupes === 1 ? "" : "s"}`}
                  {parsed.truncated > 0 && ` · ${parsed.truncated} over the limit`}
                </span>
              )}
            </div>
            <label>
              <span className={fieldLabel}>List name</span>
              <input className={field} value={file.listName} maxLength={80} onChange={(e) => setFile({ ...file, listName: e.target.value })} />
            </label>
            <div className="grid grid-cols-2 gap-2">
              {COLUMN_FIELDS.map((f) => (
                <label key={f} className="min-w-0">
                  <span className={fieldLabel}>{FIELD_LABELS[f]}</span>
                  <select
                    className={field}
                    value={file.map[f] ?? ""}
                    onChange={(e) => setFile({ ...file, map: { ...file.map, [f]: e.target.value === "" ? null : Number(e.target.value) } })}
                  >
                    <option value="">None</option>
                    {(file.rows[0] ?? []).map((h, i) => (
                      <option key={i} value={i}>
                        {h || `Column ${i + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <div className="flex gap-2 pt-1">
              <button type="button" className={btnPrimary} disabled={busy || !parsed.rows.length || !file.listName.trim()} onClick={save}>
                {busy ? "Saving…" : "Save list"}
              </button>
              <button type="button" className={btnSecondary} onClick={() => setFile(null)}>
                Cancel
              </button>
            </div>
          </div>
          <PreviewTable rows={parsed.rows.slice(0, 5)} />
        </section>
      )}
    </div>
  );
}

function PreviewTable({ rows }: { rows: { name: string; phone: string; email: string | null; city: string | null }[] }) {
  return (
    <div className="min-w-0 overflow-x-auto">
      <table className="w-full min-w-[480px] text-sm">
        <thead>
          <tr className="border-b border-line text-left">
            {["Name", "Phone", "Email", "City"].map((h) => (
              <th key={h} className={`${th} px-4 py-2.5`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.phone}>
              <td className="px-4 py-2.5 text-ink">{r.name || "—"}</td>
              <td className="px-4 py-2.5 tabular-nums">{fmtPhone(r.phone)}</td>
              <td className="px-4 py-2.5 text-muted">{r.email ?? "—"}</td>
              <td className="px-4 py-2.5 text-muted">{r.city ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------

export type GhlSeed = { tags: string[]; presetId?: string; contacts?: DialContact[]; total?: number };
const EMPTY: TagRule = { any: [], all: [], none: [] };

export function GhlPanel({
  connected,
  smartLists: initial,
  seed,
  onLoaded,
  onError,
  tools,
}: {
  connected: boolean;
  smartLists: SmartList[];
  seed?: GhlSeed;
  onLoaded: Report;
  onError: Fail;
  tools: React.ReactNode;
}) {
  const [presets, setPresets] = useState(initial);
  const [tags, setTags] = useState<string[] | null>(seed?.tags ?? null);
  const seeded = initial.find((p) => p.id === seed?.presetId);
  const [current, setCurrent] = useState<string | null>(seeded?.id ?? null);
  const [rule, setRule] = useState<TagRule>(seeded?.rule ?? EMPTY);
  const [name, setName] = useState(seeded?.name ?? "");
  const [editing, setEditing] = useState(!initial.length);
  const [busy, start] = useTransition();

  useEffect(() => {
    if (!connected || tags) return;
    loadGhlTags()
      .then((r) => ("error" in r ? onError(r.error) : setTags(r.tags)))
      .catch((e) => onError(failed(e)));
  }, [connected, tags, onError]);

  useEffect(() => {
    if (connected && seeded && seed?.contacts) onLoaded({ contacts: seed.contacts, label: seeded.name, sourceKey: sourceKey.smart(seeded.id), note: `${seed.total ?? seed.contacts.length} in GHL` });
    // Seeded once (playground); later loads come from the menu and buttons.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!connected) return <GhlNotice status={{ connected: false, error: null }} what="GHL contacts" />;

  function load(r: TagRule, label: string, key: string) {
    onLoaded(null);
    start(async () => {
      const res = await searchGhlByTags(r).catch((e) => ({ error: failed(e) }));
      if ("error" in res) return onError(res.error);
      onLoaded({
        contacts: res.contacts,
        label,
        sourceKey: key,
        note: res.capped ? `first ${res.contacts.length.toLocaleString()} of ${res.total.toLocaleString()} in GHL` : `${res.total.toLocaleString()} in GHL`,
      });
    });
  }

  function pick(id: string) {
    const p = presets.find((x) => x.id === id);
    if (!p) return;
    setCurrent(p.id);
    setRule(p.rule);
    setName(p.name);
    setEditing(false);
    load(p.rule, p.name, sourceKey.smart(p.id));
  }

  function startNew() {
    setCurrent(null);
    setRule(EMPTY);
    setName("");
    setEditing(true);
    onLoaded(null);
  }

  function save() {
    start(async () => {
      const r = await saveSmartList({ id: current, name, rule }).catch((e) => ({ error: failed(e) }));
      if ("error" in r) return onError(r.error);
      setPresets(r.lists);
      const saved = r.lists.find((l) => l.name === name.trim()) ?? r.lists[r.lists.length - 1];
      setCurrent(saved.id);
      setEditing(false);
      load(saved.rule, saved.name, sourceKey.smart(saved.id));
    });
  }

  function remove(id: string) {
    start(async () => {
      const r = await deleteSmartList(id).catch((e) => ({ error: failed(e) }));
      if ("error" in r) return onError(r.error);
      setPresets(r.lists);
      if (current === id) startNew();
    });
  }

  const preset = presets.find((p) => p.id === current);
  const hasInclude = rule.any.length + rule.all.length > 0;
  return (
    <div className="flex flex-col gap-4">
      <div className={toolbar}>
        <Menu
          icon="tag"
          title="Smart list"
          label={preset?.name ?? (editing ? "New smart list" : "Pick a smart list")}
          value={current ? [current] : []}
          options={presets.map((p) => ({ value: p.id, label: p.name }))}
          onChange={([id]) => pick(id)}
          actions={[{ label: "New smart list", run: startNew }]}
        />
        {preset && !editing && (
          <button type="button" className={btnSecondary} onClick={() => setEditing(true)}>
            Edit
          </button>
        )}
        <div className={toolsSlot}>{tools}</div>
      </div>

      {editing && (
        <section className={`${card} flex flex-col gap-3 p-4`} aria-label="Smart list">
          <div className="grid gap-3 md:grid-cols-3">
            <TagPicker label="Any of" value={rule.any} options={tags ?? []} onChange={(any) => setRule({ ...rule, any })} />
            <TagPicker label="All of" value={rule.all} options={tags ?? []} onChange={(all) => setRule({ ...rule, all })} />
            <TagPicker label="None of" value={rule.none} options={tags ?? []} onChange={(none) => setRule({ ...rule, none })} tone="red" />
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="min-w-0 flex-1 basis-56">
              <span className={fieldLabel}>Name</span>
              <input className={field} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
            </label>
            <button type="button" className={btnSecondary} disabled={busy || !hasInclude} onClick={() => load(rule, name.trim() || "Tag filter", sourceKey.tags(rule))}>
              Load contacts
            </button>
            <button type="button" className={btnSecondary} disabled={busy || !hasInclude || !name.trim()} onClick={save}>
              Save
            </button>
            {current && (
              <button type="button" className={btnDanger} disabled={busy} onClick={() => remove(current)}>
                Delete
              </button>
            )}
            {preset && (
              <button
                type="button"
                className={btnSecondary}
                onClick={() => {
                  setRule(preset.rule);
                  setName(preset.name);
                  setEditing(false);
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
