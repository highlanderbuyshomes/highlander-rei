"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { BOARDS, boardHref, boardOf, type BoardKey } from "@/lib/hub/boards";
import type { Stage } from "@/lib/hub/ghl-pipeline";
import { boardSpot, moveToBoard } from "./actions";

/** Short names for the board picker. */
const SHORT: Record<BoardKey, string> = { sellers: "Sellers", buyers: "Buyers", agents: "Agents", investors: "Investors" };

const chip = (on: boolean) =>
  `rounded-lg px-2.5 py-1.5 text-xs font-medium ring-1 ring-inset transition-colors disabled:opacity-50 ${
    on ? "bg-navy/[0.08] font-medium text-navy ring-navy/30" : "bg-white text-ink ring-line hover:bg-navy/[0.04] hover:ring-navy/30"
  }`;

/**
 * The lead's GHL pipeline, with every board one click away: on this board, a stage click moves the card
 * as before; pick another board and a stage there moves the lead across (same GHL card, history and all).
 */
export function PipelineMover({
  rowId,
  board,
  stages,
  stage,
  canPlace,
  placing,
  error,
  onPlace,
  cardClass,
}: {
  rowId: string;
  board: BoardKey;
  stages: Stage[];
  stage: string;
  canPlace: boolean;
  placing: boolean;
  error: string | null;
  onPlace: (stageId: string) => void;
  cardClass: string;
}) {
  const [view, setView] = useState<BoardKey>(board);
  const [other, setOther] = useState<{ stages: Stage[]; stageId: string } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [moved, setMoved] = useState<{ to: BoardKey; stage: string } | null>(null);
  const [moving, startMove] = useTransition();
  const [moveError, setMoveError] = useState<string | null>(null);
  const here = view === board;

  useEffect(() => {
    if (view === board) return;
    let live = true;
    boardSpot(rowId, view).then(
      (r) => live && (r.error ? setLoadError(r.error) : setOther({ stages: r.stages ?? [], stageId: r.stageId ?? "" })),
      () => live && setLoadError("Couldn't load that pipeline."),
    );
    return () => {
      live = false;
    };
  }, [view, board, rowId]);

  const move = (stageId: string) =>
    startMove(async () => {
      setMoveError(null);
      const r = await moveToBoard(rowId, board, view, stageId);
      if (r.error) return setMoveError(r.error);
      setOther((o) => (o ? { ...o, stageId } : o));
      setMoved({ to: view, stage: other?.stages.find((s) => s.id === stageId)?.name ?? "" });
    });

  const shown = here ? stages : (other?.stages ?? []);
  const current = here ? stage : (other?.stageId ?? "");
  const busy = here ? placing : moving;
  const where = (here ? stages : other?.stages)?.find((x) => x.id === current)?.name;

  return (
    <section className={cardClass}>
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted">Pipeline</span>
        {busy ? (
          <span className="text-[11px] text-muted">Saving…</span>
        ) : where ? (
          <span className="rounded-full bg-navy/[0.08] px-2 py-0.5 text-[11px] font-medium text-navy">{where}</span>
        ) : (
          <span className="text-[11px] text-muted">{!canPlace ? "Needs a phone number" : here ? "Not on the board" : other ? `Not on ${boardOf(view).label}` : ""}</span>
        )}
      </div>

      <div role="tablist" aria-label="Pipeline" className="mb-2.5 grid grid-cols-4 gap-1 rounded-lg bg-canvas p-1">
        {BOARDS.map((b) => (
          <button
            key={b.key}
            role="tab"
            aria-selected={view === b.key}
            onClick={() => {
              if (b.key === view) return;
              setOther(null);
              setLoadError(null);
              setMoveError(null);
              setView(b.key);
            }}
            className={`rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors ${view === b.key ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"}`}
          >
            {SHORT[b.key]}
            {b.key === board && <span className="ml-1 text-[9px] text-navy">●</span>}
          </button>
        ))}
      </div>

      {!here && !other && !loadError && <p className="text-xs text-muted">Loading {boardOf(view).label}…</p>}
      {loadError && !here && <p className="text-xs text-red-600">{loadError}</p>}
      {!here && other && !moved && (
        <p className="mb-2 text-[11px] text-muted">Pick a stage to move this lead to {boardOf(view).label}. Their card leaves {boardOf(board).label}.</p>
      )}

      <div className="flex flex-wrap gap-1.5">
        {shown.map((x) => (
          <button key={x.id} disabled={!canPlace || busy} onClick={() => (here ? onPlace(x.id) : x.id !== current && move(x.id))} className={chip(current === x.id)}>
            {x.name}
          </button>
        ))}
      </div>

      {moved && (
        <div className="mt-2.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          Moved to {boardOf(moved.to).label}
          {moved.stage ? ` · ${moved.stage}` : ""}.{" "}
          <Link href={boardHref("pipeline", moved.to)} className="font-medium underline">
            Open {boardOf(moved.to).label}
          </Link>
        </div>
      )}
      {(here ? error : moveError) && <div className="mt-2 text-xs text-red-600">{here ? error : moveError}</div>}
    </section>
  );
}
