import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { upsertTemplate } from "./template-actions";
import TemplateRow from "./TemplateRow";
import { btnSecondary, card, chip, field, pageWide, th } from "../_ui/look";

export const TEMPLATE_TYPES = [
  {
    type: "cash_offer",
    name: "Cash Offer",
    description: "Standard purchase agreement for cash offer transactions.",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>
        <polyline points="9 22 9 12 15 12 15 22"/>
      </svg>
    ),
  },
  {
    type: "flex_equity",
    name: "Flex Equity Program",
    description: "Flexible equity agreement for seller finance and creative deals.",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <line x1="18" y1="20" x2="18" y2="10"/>
        <line x1="12" y1="20" x2="12" y2="4"/>
        <line x1="6" y1="20" x2="6" y2="14"/>
      </svg>
    ),
  },
  {
    type: "aif_novation",
    name: "AIF / Novation Agreement",
    description: "Novation agreement granting the limited Attorney-in-Fact authority used in Flex Equity transactions.",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M16 3h5v5"/>
        <path d="M8 21H3v-5"/>
        <path d="M21 3l-7 7"/>
        <path d="M3 21l7-7"/>
        <path d="M14 3h-4a7 7 0 00-7 7v1"/>
        <path d="M10 21h4a7 7 0 007-7v-1"/>
      </svg>
    ),
  },
  {
    type: "listing",
    name: "Listing Agreement",
    description: "Listing agreement for working with real estate agents and brokers.",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
        <polyline points="14 2 14 8 20 8"/>
        <line x1="16" y1="13" x2="8" y2="13"/>
        <line x1="16" y1="17" x2="8" y2="17"/>
      </svg>
    ),
  },
];

export default async function TemplatesView({
  searchParams,
}: {
  searchParams: { type?: string; q?: string; tab?: string };
}) {
  await requireAdmin();
  const { type: typeFilter, q } = searchParams;

  const templates = await prisma.agreementTemplate.findMany({
    include: { _count: { select: { fields: true } } },
  });
  const byType = Object.fromEntries(templates.map((t) => [t.type, t]));

  const filtered = TEMPLATE_TYPES.filter((t) => {
    if (typeFilter && t.type !== typeFilter) return false;
    if (q && !t.name.toLowerCase().includes(q.toLowerCase()) && !t.description.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  return <TemplatesBody filtered={filtered} byType={byType} typeFilter={typeFilter} q={q} />;
}

type TemplateInfo = { pdfUrl: string | null; description: string | null; updatedAt: Date; _count: { fields: number } };

/** The Templates tab: type chips, search and the template list. Split out so it renders without the database. */
export function TemplatesBody({
  filtered,
  byType,
  typeFilter,
  q,
}: {
  filtered: typeof TEMPLATE_TYPES;
  byType: Record<string, TemplateInfo | undefined>;
  typeFilter?: string;
  q?: string;
}) {
  const hasFilter = !!(typeFilter || q);
  return (
    <main className={`${pageWide} space-y-4`}>
      <div className="flex flex-wrap items-center gap-2">
        <div className="no-scrollbar flex max-w-full gap-1.5 overflow-x-auto">
          <Link href="/admin/agreements?tab=templates" className={chip(!typeFilter)}>
            All templates
            <span className="text-xs tabular-nums opacity-70">{TEMPLATE_TYPES.length}</span>
          </Link>
          {TEMPLATE_TYPES.map(({ type, name }) => {
            const active = typeFilter === type;
            return (
              <Link key={type} href={active ? "/admin/agreements?tab=templates" : `/admin/agreements?tab=templates&type=${type}`} className={chip(active)}>
                {name}
              </Link>
            );
          })}
        </div>
        <form method="GET" action="/admin/agreements" className="flex w-full gap-2 sm:ml-auto sm:w-auto">
          <input type="hidden" name="tab" value="templates" />
          {typeFilter && <input type="hidden" name="type" value={typeFilter} />}
          <input name="q" defaultValue={q ?? ""} placeholder="Search templates…" className={`${field} sm:w-60`} />
          <button type="submit" className={btnSecondary}>Search</button>
          {hasFilter && (
            <Link href="/admin/agreements?tab=templates" className={btnSecondary}>
              Clear
            </Link>
          )}
        </form>
      </div>

      <div className={`overflow-hidden ${card}`}>
        <div className={`hidden grid-cols-[1.4fr_1.8fr_110px_auto] gap-3 border-b border-line bg-canvas/60 px-5 py-2.5 md:grid ${th}`}>
          <div>Name</div>
          <div>Description</div>
          <div>Status</div>
          <div className="w-[150px]" />
        </div>

        {filtered.map(({ type, name, description, icon }, i) => {
          const existing = byType[type];
          const upsertWithType = upsertTemplate.bind(null, type);
          return (
            <TemplateRow
              key={type}
              type={type}
              name={name}
              description={description}
              icon={icon}
              hasPdf={!!existing?.pdfUrl}
              fieldCount={existing?._count.fields ?? 0}
              pdfUrl={existing?.pdfUrl ?? null}
              currentDescription={existing?.description ?? ""}
              updatedAt={existing?.updatedAt ?? null}
              upsertAction={upsertWithType}
              isLast={i === filtered.length - 1}
            />
          );
        })}
        {!filtered.length && <p className="px-5 py-10 text-center text-sm text-muted">No templates match.</p>}
      </div>
    </main>
  );
}
