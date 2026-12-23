import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { TEMPLATE_TYPES, TemplatesBody } from "./templates-body";

export { TEMPLATE_TYPES, TemplatesBody };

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
