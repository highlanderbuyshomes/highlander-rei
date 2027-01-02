"use client";

// The three places a call list comes from: a pipeline board, an uploaded CSV, or GHL contacts by tag. Each one
// is a toolbar row of dropdowns (Dashboard "Everyone" picker look) with the session controls (`tools`) at the end.
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { BOARDS, boardOf, type BoardKey } from "@/lib/hub/boards";
import { phone as fmtPhone } from "@/lib/hub/format";
import {
  COLUMN_FIELDS,
  FIELD_LABELS,
  MAX_LIST_ROWS,
  MAX_PHONES,
  matchColumns,
  matchPhoneColumns,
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
import { btnDanger, btnPrimary, btnSecondary, card, chip, field, fieldLabel, pill, th } from "../../_ui/look";
import { GhlNotice } from "../../pipeline/_ui/ghl-notice";
import { deleteSmartList, deleteUploadedList, loadGhlTags, loadPipelineSource, loadUploadedList, saveSmartList, saveUploadedList, searchGhlByTags, setUploadedListBoard } from "../actions";
import { Menu, Svg, TagPicker } from "./bits";

/** `board`: who's on the list, so the Single Line Dialer opens on that board (unset: ask first). */
export type Candidate = { contacts: DialContact[]; label: string; sourceKey: string; note?: string; board?: BoardKey };
type Report = (c: Candidate | null) => void;
type Fail = (text: string) => void;

const shortDate = (d: Date | number) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const failed = (e: unknown) => (e instanceof Error ? e.message : "Couldn't reach the server");
const toolbar = "flex flex-wrap items-center gap-2";
const DIAL_BOARDS: BoardKey[] = ["sellers", "buyers", "investors", "agents"];
const boardOptions = DIAL_BOARDS.map((k) => ({ value: k, label: boardOf(k).label }));

/** "Who's on this list?": Sellers, Buyers, Investors or Agent Outreach; picks the board the dialer works on. */
function WhoMenu({ value, onChange }: { value: BoardKey | null | undefined; onChange: (b: BoardKey) => void }) {
  return (
    <Menu
      icon="board"
      title="Who's on this list"
      label={value ? `Calling ${boardOf(value).label}` : "Who's on this list?"}
      value={value ? [value] : []}
      options={boardOptions}
      onChange={([b]) => onChange(b as BoardKey)}
      className={value ? "" : "[&>button]:border-amber-400 [&>button]:bg-amber-50"}
    />
  );
}
/** Session controls (skip window, Start dialing): end of the row on desktop, their own line on phones. */
const toolsSlot = "flex items-center gap-2 max-sm:w-full sm:ml-auto";

// ---------------------------------------------------------------------------------------------------------

export type PipelineSeed = { board: BoardKey; stages: { id: string; name: string }[]; contacts: DialContact[]; picked?: string[] };

export function PipelinePanel({ seed, onLoaded, onError, tools, lead }: { seed?: PipelineSeed; onLoaded: Report; onError: Fail; tools: React.ReactNode; lead?: React.ReactNode }) {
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
    onLoaded({ contacts, label: [boardOf(board).label, names.length ? names.join(", ") : "All stages"].join(" · "), sourceKey: sourceKey.pipeline(board, picked), board });
  }, [ready, picked, board, onLoaded]);

  const stages = ready?.stages ?? [];
  const names = stages.filter((s) => picked.includes(s.id)).map((s) => s.name);
  return (
    <div className={toolbar}>
      {lead}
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

export function UploadPanel({ lists: initialLists, seed, onLoaded, onError, tools, lead }: { lists: ListInfo[]; seed?: UploadSeed; onLoaded: Report; onError: Fail; tools: React.ReactNode; lead?: React.ReactNode }) {
  const [lists, setLists] = useState(initialLists);
  const [picked, setPicked] = useState<string | null>(null);
  const [file, setFile] = useState<{ name: string; rows: string[][]; map: ColumnMap; phones: number[]; listName: string; board?: BoardKey } | null>(() => (seed ? fromText(seed.fileName, seed.text) : null));
  // The loaded list's contacts, so changing who's on it re-reports them with the new board.
  const [loaded, setLoaded] = useState<Candidate | null>(null);
  const [busy, start] = useTransition();
  const [editCols, setEditCols] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const parsed = useMemo(() => (file ? rowsFromCsv(file.rows, file.map, file.phones) : null), [file]);

  function fromText(name: string, text: string) {
    const rows = parseCsv(text);
    const header = rows[0] ?? [];
    const map = matchColumns(header);
    // Every phone-looking column comes along (Phone 1…Phone 5): we rarely know which line answers.
    const phones = matchPhoneColumns(header).filter((i) => i !== map.phone);
    if (map.phone == null && phones.length) map.phone = phones.shift()!;
    // Grok drops a fresh list every weekday, so the default name carries the day it came in.
    return { name, rows, map, phones: phones.slice(0, MAX_PHONES - 1), listName: `${name.replace(/\.csv$/i, "").slice(0, 68)} · ${shortDate(Date.now())}` };
  }

  async function choose(f: File | undefined) {
    if (!f) return;
    if (f.size > 25_000_000) return onError("That file is over 25 MB");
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
      const c = { contacts: r.contacts, label: l.name, sourceKey: sourceKey.list(l.id), board: l.board };
      setLoaded(c);
      onLoaded(c);
    });
  }

  function save() {
    if (!file || !parsed?.rows.length) return;
    start(async () => {
      const r = await saveUploadedList(file.listName, parsed.rows, file.board).catch((e) => ({ error: failed(e) }));
      if ("error" in r) return onError(r.error);
      setLists((ls) => [r.list, ...ls].slice(0, 20));
      setPicked(r.list.id);
      setFile(null);
      const c = { contacts: parsed.rows.map((row, i) => rowContact(r.list.id, row, i)), label: r.list.name, sourceKey: sourceKey.list(r.list.id), board: r.list.board };
      setLoaded(c);
      onLoaded(c);
    });
  }

  function setWho(l: ListInfo, board: BoardKey) {
    setLists((ls) => ls.map((x) => (x.id === l.id ? { ...x, board } : x)));
    if (loaded?.sourceKey === sourceKey.list(l.id)) {
      const c = { ...loaded, board };
      setLoaded(c);
      onLoaded(c);
    }
    setUploadedListBoard(l.id, board)
      .then((r) => "error" in r && onError(r.error))
      .catch((e) => onError(failed(e)));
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
  const matched = file ? COLUMN_FIELDS.filter((f) => f !== "phone" && file.map[f] != null).length : 0;
  const phoneCols = file ? (file.map.phone != null ? 1 : 0) + file.phones.length : 0;
  const backups = parsed ? parsed.rows.filter((r) => r.phones?.length).length : 0;
  // No phone column means nothing to dial: open the column editor until one is picked.
  const colsOpen = editCols || (file != null && file.map.phone == null);
  return (
    <div className="flex flex-col gap-4">
      <div className={toolbar}>
        {lead}
        <Menu
          icon="list"
          title="List"
          label={file ? "New list" : (current?.name ?? (lists.length ? "Pick a list" : "No lists yet"))}
          value={picked ? [picked] : []}
          options={lists.map((l) => ({ value: l.id, label: l.name, hint: `${l.count.toLocaleString()} · ${shortDate(l.createdAt)}` }))}
          onChange={([id]) => open(id)}
          actions={current ? [{ label: `Delete “${current.name}”`, run: () => remove(current.id) }] : []}
        />
        {current && !file && <WhoMenu value={current.board} onChange={(b) => setWho(current, b)} />}
        <button type="button" className={btnSecondary} onClick={() => input.current?.click()}>
          <Svg className="h-4 w-4 text-muted">
            <path d="M12 16V4m0 0-4.5 4.5M12 4l4.5 4.5M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
          </Svg>
          Upload CSV
        </button>
        <input
          ref={input}
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            choose(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {!file && <div className={toolsSlot}>{tools}</div>}
      </div>

      {file && parsed && (
        <section className={card} aria-label="New list">
          <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
            <label className="min-w-0 flex-1 basis-72">
              <span className="sr-only">List name</span>
              <input className={`${field} h-10 font-medium`} value={file.listName} maxLength={80} onChange={(e) => setFile({ ...file, listName: e.target.value })} />
            </label>
            <div className="flex gap-2">
              <button type="button" className={btnSecondary} onClick={() => setFile(null)}>
                Cancel
              </button>
              <button
                type="button"
                className={btnPrimary}
                disabled={busy || !parsed.rows.length || !file.listName.trim() || !file.board}
                title={file.board ? undefined : "Pick who's on this list"}
                onClick={save}
              >
                {busy ? "Saving…" : `Save ${parsed.rows.length.toLocaleString()} contacts`}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
            <span className={`text-xs font-medium ${file.board ? "text-muted" : "text-amber-700"}`}>Who&apos;s on this list?</span>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Who's on this list">
              {DIAL_BOARDS.map((k) => (
                <button key={k} type="button" role="radio" aria-checked={file.board === k} className={chip(file.board === k)} onClick={() => setFile({ ...file, board: k })}>
                  {boardOf(k).label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
            <span className={pill(parsed.rows.length ? "green" : "red")}>{parsed.rows.length.toLocaleString()} ready to dial</span>
            {parsed.noPhone > 0 && (
              <span className={pill("gray")} title="Rows without a valid US phone are skipped">
                {parsed.noPhone.toLocaleString()} no phone
              </span>
            )}
            {parsed.dupes > 0 && (
              <span className={pill("gray")} title="Repeat phone numbers are kept once">
                {parsed.dupes.toLocaleString()} duplicate{parsed.dupes === 1 ? "" : "s"}
              </span>
            )}
            {backups > 0 && (
              <span className={pill("navy")} title="Rows with more than one number: the others show in the dialer to try next">
                {backups.toLocaleString()} with backup numbers
              </span>
            )}
            {parsed.truncated > 0 && (
              <span className={pill("amber")} title={`A list holds up to ${MAX_LIST_ROWS.toLocaleString()} contacts`}>
                {parsed.truncated.toLocaleString()} over the {MAX_LIST_ROWS.toLocaleString()} cap
              </span>
            )}
            <button
              type="button"
              aria-expanded={colsOpen}
              onClick={() => setEditCols(!colsOpen)}
              className="ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-muted transition-colors hover:text-ink"
            >
              {phoneCols} phone column{phoneCols === 1 ? "" : "s"} · {matched} of {COLUMN_FIELDS.length - 1} other fields
              <Svg className={`h-3.5 w-3.5 transition-transform ${colsOpen ? "rotate-180" : ""}`}>
                <path d="m6 9 6 6 6-6" />
              </Svg>
            </button>
          </div>

          {colsOpen && (
            <ColumnEditor
              header={file.rows[0] ?? []}
              sample={file.rows.slice(1, 30)}
              map={file.map}
              phones={file.phones}
              onChange={(map, phones) => setFile({ ...file, map, phones })}
            />
          )}

          <PreviewTable rows={parsed.rows.slice(0, 8)} total={parsed.rows.length} />
        </section>
      )}
    </div>
  );
}

/** One field's column: a dropdown of the file's columns, each with a sample value from the first rows. */
function ColumnPick({ label, value, header, sample, onChange, onRemove, warn }: { label: string; value: number | null; header: string[]; sample: string[][]; onChange: (i: number | null) => void; onRemove?: () => void; warn?: boolean }) {
  const example = (i: number) => {
    const v = sample.map((r) => r[i]?.trim()).find(Boolean);
    return v ? (v.length > 22 ? `${v.slice(0, 21)}…` : v) : undefined;
  };
  const name = (i: number) => header[i]?.trim() || `Column ${i + 1}`;
  return (
    <div className="min-w-0">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className={`text-xs font-medium ${warn ? "text-red-600" : "text-muted"}`}>{label}</span>
        {onRemove && (
          <button type="button" onClick={onRemove} aria-label={`Remove ${label}`} className="text-xs text-muted hover:text-red-600">
            Remove
          </button>
        )}
      </div>
      <Menu
        title={label}
        label={value == null ? "Not in file" : name(value)}
        value={value == null ? ["none"] : [String(value)]}
        options={[{ value: "none", label: "Not in file" }, ...header.map((_, i) => ({ value: String(i), label: name(i), hint: example(i) }))]}
        onChange={([v]) => onChange(v === "none" ? null : Number(v))}
        className={`[&>button]:w-full ${value == null ? "[&>button]:text-muted" : ""} ${warn ? "[&>button]:border-red-300" : ""}`}
      />
    </div>
  );
}

const NAME_FIELDS = ["name", "first", "last"] as const;
const OTHER_FIELDS = ["email", "address", "city", "state", "zip"] as const;

/** Which column holds what: names, every phone line (add as many as the file has), then email and property. */
function ColumnEditor({ header, sample, map, phones, onChange }: { header: string[]; sample: string[][]; map: ColumnMap; phones: number[]; onChange: (map: ColumnMap, phones: number[]) => void }) {
  const group = "grid gap-3 sm:grid-cols-2 lg:grid-cols-3";
  const heading = "text-[11px] font-medium uppercase tracking-wide text-muted";
  const unused = header.map((_, i) => i).find((i) => i !== map.phone && !phones.includes(i) && !Object.values(map).includes(i));
  return (
    <div className="flex flex-col gap-4 border-b border-line bg-canvas/40 px-4 py-4">
      <div className="flex flex-col gap-2">
        <h3 className={heading}>Name</h3>
        <div className={group}>
          {NAME_FIELDS.map((f) => (
            <ColumnPick key={f} label={FIELD_LABELS[f]} value={map[f]} header={header} sample={sample} onChange={(i) => onChange({ ...map, [f]: i }, phones)} />
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <h3 className={heading}>Phone numbers</h3>
          <span className="text-xs text-muted">Called in this order: the first good number rings first, the rest show in the dialer to try next.</span>
        </div>
        <div className={group}>
          <ColumnPick label="Phone 1" value={map.phone} header={header} sample={sample} warn={map.phone == null} onChange={(i) => onChange({ ...map, phone: i }, phones)} />
          {phones.map((p, n) => (
            <ColumnPick
              key={n}
              label={`Phone ${n + 2}`}
              value={p}
              header={header}
              sample={sample}
              onChange={(i) => onChange(map, i == null ? phones.filter((_, k) => k !== n) : phones.map((x, k) => (k === n ? i : x)))}
              onRemove={() => onChange(map, phones.filter((_, k) => k !== n))}
            />
          ))}
          {phones.length < MAX_PHONES - 1 && unused != null && (
            <div className="flex items-end">
              <button type="button" className={`${btnSecondary} w-full border-dashed text-muted`} onClick={() => onChange(map, [...phones, unused])}>
                + Add phone
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className={heading}>Email &amp; property</h3>
        <div className={group}>
          {OTHER_FIELDS.map((f) => (
            <ColumnPick key={f} label={FIELD_LABELS[f]} value={map[f]} header={header} sample={sample} onChange={(i) => onChange({ ...map, [f]: i }, phones)} />
          ))}
        </div>
      </div>
    </div>
  );
}

function PreviewTable({ rows, total }: { rows: { name: string; phone: string; phones?: string[]; email: string | null; address: string | null; city: string | null }[]; total: number }) {
  if (!rows.length) return <p className="px-4 py-8 text-center text-sm text-muted">No dialable rows. Check the Phone column.</p>;
  return (
    <div className="min-w-0 overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-line text-left">
            {["Name", "Phone", "Property", "Email"].map((h) => (
              <th key={h} className={`${th} px-4 py-2`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.phone}>
              <td className="max-w-[220px] truncate px-4 py-2 font-medium text-ink">{r.name || "—"}</td>
              <td className="whitespace-nowrap px-4 py-2 tabular-nums">
                {fmtPhone(r.phone)}
                {r.phones?.length ? (
                  <span className="ml-1.5 rounded-full bg-navy/10 px-1.5 py-px text-[11px] font-medium text-navy" title={r.phones.map(fmtPhone).join(", ")}>
                    +{r.phones.length}
                  </span>
                ) : null}
              </td>
              <td className="max-w-[320px] truncate px-4 py-2 text-muted">{[r.address, r.city].filter(Boolean).join(", ") || "—"}</td>
              <td className="max-w-[240px] truncate px-4 py-2 text-muted">{r.email ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {total > rows.length && (
        <p className="border-t border-line px-4 py-2 text-xs text-muted">
          Showing {rows.length} of {total.toLocaleString()}
        </p>
      )}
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
  lead,
}: {
  connected: boolean;
  smartLists: SmartList[];
  seed?: GhlSeed;
  onLoaded: Report;
  onError: Fail;
  tools: React.ReactNode;
  lead?: React.ReactNode;
}) {
  const [presets, setPresets] = useState(initial);
  const [tags, setTags] = useState<string[] | null>(seed?.tags ?? null);
  const seeded = initial.find((p) => p.id === seed?.presetId);
  const [current, setCurrent] = useState<string | null>(seeded?.id ?? null);
  const [rule, setRule] = useState<TagRule>(seeded?.rule ?? EMPTY);
  const [name, setName] = useState(seeded?.name ?? "");
  const [editing, setEditing] = useState(!initial.length);
  const [busy, start] = useTransition();
  const [who, setWho] = useState<BoardKey | null>(null);
  const [loaded, setLoaded] = useState<Candidate | null>(null);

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

  if (!connected)
    return (
      <div className="flex flex-col gap-4">
        {lead && <div className={toolbar}>{lead}</div>}
        <GhlNotice status={{ connected: false, error: null }} what="GHL contacts" />
      </div>
    );

  function load(r: TagRule, label: string, key: string) {
    setLoaded(null);
    onLoaded(null);
    start(async () => {
      const res = await searchGhlByTags(r).catch((e) => ({ error: failed(e) }));
      if ("error" in res) return onError(res.error);
      const c: Candidate = {
        contacts: res.contacts,
        label,
        sourceKey: key,
        note: res.capped ? `first ${res.contacts.length.toLocaleString()} of ${res.total.toLocaleString()} in GHL` : `${res.total.toLocaleString()} in GHL`,
        board: who ?? undefined,
      };
      setLoaded(c);
      onLoaded(c);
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
    setLoaded(null);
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
        {lead}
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
        <WhoMenu
          value={who}
          onChange={(b) => {
            setWho(b);
            if (loaded) {
              const c = { ...loaded, board: b };
              setLoaded(c);
              onLoaded(c);
            }
          }}
        />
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
