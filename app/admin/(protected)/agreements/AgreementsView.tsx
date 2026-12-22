import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { clock } from "@/lib/hub/format";
import { esignStatus, esignStatusWhere, parseRange, parseTab, rangeStart } from "@/lib/esign-status";
import { ESignList } from "./_ui/esign-list";
import type { ESignCounts, ESignFilterState } from "./_ui/filters";
import { TYPE_LABELS } from "./_ui/look";

const PAGE_SIZE = 50;

export default async function AgreementsView({
  searchParams,
}: {
  searchParams: { status?: string; sent?: string; q?: string; type?: string; page?: string };
}) {
  await requireAdmin();
  const { now } = clock();
  const filters: ESignFilterState = {
    tab: parseTab(searchParams.status),
    range: parseRange(searchParams.sent),
    q: (searchParams.q ?? "").trim(),
    type: searchParams.type && searchParams.type in TYPE_LABELS ? searchParams.type : "",
  };
  const currentPage = Math.max(1, Number(searchParams.page) || 1);
  const since = rangeStart(filters.range, now);

  // Search, type and date narrow the list first; the status counts follow them (as on THC's E-Sign page).
  const narrow: Prisma.AgreementWhereInput = {
    ...(filters.type ? { type: filters.type } : {}),
    ...(since ? { createdAt: { gte: since } } : {}),
    ...(filters.q
      ? { OR: [{ address: { contains: filters.q, mode: "insensitive" } }, { sellers: { contains: filters.q, mode: "insensitive" } }] }
      : {}),
  };
  const where: Prisma.AgreementWhereInput = { ...narrow, ...esignStatusWhere(filters.tab) };

  const [rows, total, groups] = await Promise.all([
    prisma.agreement.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (currentPage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true, type: true, address: true, sellers: true, status: true, createdAt: true, pdfUrl: true, completedPdfUrl: true,
        signers: { orderBy: { order: "asc" }, select: { id: true, name: true, email: true, signedAt: true, emailedAt: true } },
      },
    }),
    prisma.agreement.count({ where }),
    prisma.agreement.groupBy({ by: ["status"], where: narrow, _count: true }),
  ]);

  const counts: ESignCounts = { waiting: 0, signed: 0, cancelled: 0, all: 0 };
  for (const g of groups) {
    counts[esignStatus(g)] += g._count;
    counts.all += g._count;
  }

  return <ESignList rows={rows} counts={counts} filters={filters} total={total} page={currentPage} pageSize={PAGE_SIZE} now={now} />;
}
