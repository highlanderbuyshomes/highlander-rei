// The E-Sign document list in THC's look (src/app/admin/sign/sign-admin.tsx SignAdmin + Doc): a filter bar,
// one card per agreement with its signers underneath. Presentational: AgreementsView loads the rows.
import Link from "next/link";
import { ChevronLeft, ChevronRight, FileText, Inbox, Plus } from "lucide-react";
import { esignStatus } from "@/lib/esign-status";
import { ago } from "@/lib/hub/format";
import { ClearFilters, ESignFilters } from "./esign-filters";
import { filterHref, isFiltered, type ESignCounts, type ESignFilterState } from "./filters";
import { Avatar, Chip, SIGNER_STATUS, TYPE_LABELS, card, docLook, iconBtn, primaryBtn, signerStatusOf, smallBtn } from "./look";

export type ESignRow = {
  id: string;
  type: string;
  address: string;
  sellers: string;
  status: string;
  createdAt: Date;
  pdfUrl: string | null;
  completedPdfUrl: string | null;
  signers: { id: string; name: string; email: string; signedAt: Date | null; emailedAt: Date | null }[];
};

export function ESignList({
  rows,
  counts,
  filters,
  total,
  page,
  pageSize,
  now,
  path = "/admin/agreements",
}: {
  rows: ESignRow[];
  counts: ESignCounts;
  filters: ESignFilterState;
  total: number;
  page: number;
  pageSize: number;
  now: number;
  path?: string;
}) {
  const filtered = isFiltered(filters);
  const narrowed = filters.q.trim() !== "" || filters.range !== "all" || filters.type !== "";
  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <section className="min-w-0 space-y-3">
      <div className="flex items-center gap-3">
        <h2 className="text-lg font-semibold tracking-tight text-ink">Documents</h2>
        <span className="text-sm text-muted tabular-nums">{total}</span>
        {filtered && <ClearFilters />}
      </div>

      <ESignFilters filters={filters} counts={counts} />

      {rows.length ? (
        rows.map((a) => <Doc key={a.id} a={a} now={now} />)
      ) : (
        <div className={`${card} flex flex-col items-center gap-2 px-4 py-14 text-center`}>
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-canvas text-muted">
            <Inbox className="h-5 w-5" strokeWidth={1.75} />
          </span>
          <p className="text-sm font-medium text-ink">
            {narrowed
              ? "No agreements match these filters"
              : filters.tab === "waiting"
                ? "Nothing waiting on a signature"
                : filters.tab === "signed"
                  ? "No signed agreements yet"
                  : filters.tab === "cancelled"
                    ? "No cancelled agreements"
                    : "No agreements yet"}
          </p>
          <p className="text-xs text-muted">{narrowed ? "Try a different search, type or date range." : "Create one from an uploaded and mapped template."}</p>
          {!narrowed && (
            <Link href="/admin/agreements/new" className={`${primaryBtn} mt-2 h-9`}>
              <Plus className="h-4 w-4" strokeWidth={2} />
              New agreement
            </Link>
          )}
        </div>
      )}

      {total > pageSize && (
        <div className="flex items-center justify-between gap-3 pt-1 text-xs text-muted">
          <span className="tabular-nums">
            {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
          </span>
          <div className="flex gap-1">
            {page > 1 && (
              <Link href={filterHref(path, filters, page - 1)} className={`${smallBtn} border border-line bg-white text-ink hover:text-navy`}>
                <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
                Previous
              </Link>
            )}
            {page < pages && (
              <Link href={filterHref(path, filters, page + 1)} className={`${smallBtn} border border-line bg-white text-ink hover:text-navy`}>
                Next
                <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
              </Link>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function Doc({ a, now }: { a: ESignRow; now: number }) {
  const state = esignStatus(a);
  const look = docLook(a.status);
  const done = a.signers.filter((s) => s.signedAt).length;
  const tile = state === "signed" ? "bg-emerald-50 text-emerald-600" : state === "cancelled" ? "bg-canvas text-muted" : "bg-navy/[0.06] text-navy";
  const pdf = state === "signed" ? (a.completedPdfUrl ?? a.pdfUrl) : a.pdfUrl;
  const href = `/admin/agreements/${a.id}`;

  return (
    <article className={`${card} animate-rise transition-shadow hover:shadow-[0_4px_16px_rgba(16,24,40,0.06)]`}>
      <div className="flex items-center gap-3 px-4 pt-4 pb-3 sm:px-5">
        <Link href={href} className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tile}`} aria-hidden tabIndex={-1}>
          <FileText className="h-5 w-5" strokeWidth={1.75} />
        </Link>
        <Link href={href} className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate font-semibold text-ink" title={a.address}>
              {a.address}
            </span>
          </div>
          <div className="mt-0.5 flex min-w-0 items-center gap-2 whitespace-nowrap text-xs text-muted">
            <span className="truncate">{TYPE_LABELS[a.type] ?? a.type}</span>
            <span aria-hidden>·</span>
            <span className="shrink-0">Created {ago(new Date(a.createdAt).getTime(), now)}</span>
            {a.signers.length > 1 && (
              <span className="flex shrink-0 items-center gap-1.5 max-sm:hidden">
                <span className="flex gap-0.5" aria-hidden>
                  {a.signers.map((s) => (
                    <span key={s.id} className={`h-1.5 w-3 rounded-full ${s.signedAt ? "bg-emerald-500" : "bg-line"}`} />
                  ))}
                </span>
                <span>
                  {done} of {a.signers.length} signed
                </span>
              </span>
            )}
          </div>
        </Link>
        <span className="max-sm:hidden">
          <Chip look={look} />
        </span>
        {pdf && (
          <a
            href={pdf}
            target="_blank"
            rel="noopener noreferrer"
            title={state === "signed" ? "Signed PDF" : "View PDF"}
            className={`${smallBtn} ${state === "signed" ? "bg-navy text-white hover:bg-navy-deep" : "text-navy hover:bg-canvas"}`}
          >
            <FileText className="h-4 w-4" strokeWidth={1.75} />
            <span className="max-sm:hidden">{state === "signed" ? "Signed PDF" : "PDF"}</span>
          </a>
        )}
        <Link href={href} title="Open agreement" aria-label="Open agreement" className={iconBtn}>
          <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
        </Link>
      </div>

      {a.signers.length > 0 ? (
        <ul className="divide-y divide-line/60 border-t border-line/60">
          {a.signers.map((s) => {
            const st = SIGNER_STATUS[signerStatusOf(s, a.status === "void")];
            const at = s.signedAt ?? (a.status === "void" ? null : s.emailedAt);
            return (
              <li key={s.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <Avatar name={s.name} tone={st.avatar} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-ink">{s.name}</div>
                  <div className="truncate text-xs text-muted">{s.email}</div>
                </div>
                <span className="flex shrink-0 items-center gap-2 text-xs">
                  <Chip look={st} />
                  <span className="w-14 text-muted tabular-nums max-sm:hidden">{at ? ago(new Date(at).getTime(), now) : ""}</span>
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="flex items-center gap-3 border-t border-line/60 px-4 py-3 sm:px-5">
          <Avatar name={a.sellers} />
          <div className="min-w-0 flex-1 truncate text-sm text-ink">{a.sellers}</div>
          <span className="sm:hidden">
            <Chip look={look} />
          </span>
        </div>
      )}
    </article>
  );
}
