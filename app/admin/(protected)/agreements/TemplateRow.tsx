"use client";

import { useState } from "react";
import Link from "next/link";
import { btnPrimary, btnSecondary, field, fieldLabel, pill } from "../_ui/look";

type Props = {
  type: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  hasPdf: boolean;
  fieldCount: number;
  pdfUrl: string | null;
  currentDescription: string;
  updatedAt: Date | null;
  upsertAction: (formData: FormData) => Promise<void>;
  isLast: boolean;
};

export default function TemplateRow({
  type, name, description, icon, hasPdf, fieldCount, pdfUrl, updatedAt, upsertAction, isLast,
}: Props) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const ready = hasPdf && fieldCount > 0;

  return (
    <div className="border-b border-line last:border-b-0" data-last={isLast || undefined}>
      {/* Main row */}
      <div className="grid gap-3 px-4 py-4 transition-colors hover:bg-canvas/60 sm:px-5 md:gap-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,2fr)_120px_230px] md:items-center">
        <div className="flex items-center gap-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-navy/[0.08] text-navy">{icon}</span>
          <div className="min-w-0">
            <div className="text-sm font-medium text-ink">{name}</div>
            {updatedAt && (
              <div className="mt-0.5 text-xs text-muted">
                Updated {new Date(updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
              </div>
            )}
          </div>
        </div>

        {editing ? (
          <form
            action={async (f) => {
              await upsertAction(f);
              setEditing(false);
            }}
            className="flex flex-col gap-2"
          >
            <textarea name="description" defaultValue={description} rows={3} autoFocus maxLength={300} aria-label={`${name} description`} className={`${field} h-auto min-h-[5.5rem] resize-none py-2 text-sm`} />
            <div className="flex gap-2">
              <button type="submit" className={`${btnPrimary} h-8 px-3`}>Save</button>
              <button type="button" onClick={() => setEditing(false)} className={`${btnSecondary} h-8 px-3`}>Cancel</button>
            </div>
          </form>
        ) : (
          <button type="button" onClick={() => setEditing(true)} title="Edit description" className="group flex items-start gap-2 text-left text-sm leading-relaxed text-muted hover:text-ink">
            <span className="min-w-0">{description}</span>
            <svg viewBox="0 0 24 24" className="mt-1 h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 max-md:opacity-60" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" />
            </svg>
          </button>
        )}

        <div>
          {ready ? (
            <span className={pill("green")}>
              <svg width="9" height="9" viewBox="0 0 12 12" fill="none"><path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
              Ready
            </span>
          ) : hasPdf ? (
            <span className={pill("amber")}>Needs fields</span>
          ) : (
            <span className={pill("gray")}>No PDF</span>
          )}
        </div>

        <div className="flex items-center gap-2 md:justify-end">
          {ready ? (
            <Link href={`/admin/agreements/new?template=${type}`} className={`${btnPrimary} h-8 px-3`}>
              Use
            </Link>
          ) : null}
          <Link href={`/admin/agreements/templates/${type}`} className={`${btnSecondary} h-8 px-3`}>
            {hasPdf && fieldCount === 0 ? "Map fields" : "Edit"}
          </Link>
          <button
            onClick={() => setOpen(o => !o)}
            title={hasPdf ? "View / Replace PDF" : "Upload PDF"}
            className={`${btnSecondary} h-8 px-3 ${open ? "border-navy/30 bg-navy/[0.06] text-navy" : ""}`}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>
              <polyline points="17 8 12 3 7 8"/>
              <line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
            PDF
          </button>
        </div>
      </div>

      {/* Collapsible upload form */}
      {open && (
        <form action={upsertAction} className="flex flex-wrap items-end gap-3 border-t border-line bg-canvas/60 px-4 pb-4 pt-3 sm:px-5">
          {hasPdf && (
            <a href={pdfUrl!} target="_blank" rel="noopener noreferrer" className="w-full text-xs font-medium text-navy hover:underline">
              View current PDF ↗
            </a>
          )}
          <div className="min-w-[200px] flex-1">
            <label className={fieldLabel}>{hasPdf ? "Replace PDF" : "Upload PDF"}</label>
            <input name="pdfFile" type="file" accept="application/pdf" required className={`${field} py-1.5 text-xs`} />
          </div>
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={() => setOpen(false)} className={btnSecondary}>
              Cancel
            </button>
            <button type="submit" className={btnPrimary}>
              Save
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
