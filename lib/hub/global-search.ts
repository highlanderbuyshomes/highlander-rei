import "server-only";
import { sql } from "./db";
import { ghl, ghlConfig, contactName, type GhlContact } from "./ghl";
import { prisma } from "@/lib/prisma";

/** One hit in the header search: what it is, a line under it, and where it opens. */
export type SearchHit = { id: string; title: string; sub: string; href: string };
export type SearchResults = { people: SearchHit[]; messages: SearchHit[]; documents: SearchHit[] };

const pretty = (v: string | null | undefined) => {
  const d = (v ?? "").replace(/\D/g, "").slice(-10);
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : (v ?? "");
};
const thread = (id: string) => `/admin/inbox/all?c=${encodeURIComponent(id)}`;
/** Escapes LIKE wildcards so a typed % or _ matches itself. */
const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
const snippet = (body: string, q: string) => {
  const i = body.toLowerCase().indexOf(q.toLowerCase());
  const start = Math.max(0, i - 30);
  return `${start > 0 ? "…" : ""}${body.slice(start, start + 110).replace(/\s+/g, " ").trim()}`;
};

/**
 * Everything the header search finds for `q`: people (Highlander's threads, then GHL contacts not in them),
 * texts that mention it, and E-Sign documents by address or seller. Each source fails on its own.
 */
export async function globalSearch(raw: string): Promise<SearchResults> {
  const q = raw.trim().slice(0, 80);
  if (q.length < 2) return { people: [], messages: [], documents: [] };
  const digits = q.replace(/\D/g, "");
  const phoneLike = digits.length >= 3 ? `%${digits}%` : null;

  const [threads, ghlPeople, msgs, docs] = await Promise.all([
    sql`SELECT id, name, phone, email, tags FROM hub_buyers
        WHERE name ILIKE ${like(q)} OR email ILIKE ${like(q)}
           OR (${phoneLike}::text IS NOT NULL AND regexp_replace(coalesce(phone, ''), '\\D', '', 'g') LIKE ${phoneLike})
        ORDER BY last_in DESC NULLS LAST LIMIT 6`.catch(() => []),
    ghlConfig()
      ? ghl<{ contacts?: GhlContact[] }>("/contacts/search", { method: "POST", body: { locationId: ghlConfig()!.locationId, query: q, pageLimit: 6 }, timeoutMs: 3000 })
          .then((r) => r.contacts ?? [])
          .catch(() => [] as GhlContact[])
      : Promise.resolve([] as GhlContact[]),
    sql`SELECT r.activity_id, r.buyer_id, r.body, b.name FROM hub_buyer_replies r JOIN hub_buyers b ON b.id = r.buyer_id
        WHERE r.body ILIKE ${like(q)} ORDER BY r.at DESC LIMIT 5`.catch(() => []),
    prisma.agreement
      .findMany({
        where: { OR: [{ address: { contains: q, mode: "insensitive" } }, { sellers: { contains: q, mode: "insensitive" } }] },
        select: { id: true, address: true, sellers: true, type: true, status: true },
        orderBy: { updatedAt: "desc" },
        take: 4,
      })
      .catch(() => []),
  ]);

  const people: SearchHit[] = threads.map((r) => ({
    id: r.id as string,
    title: (r.name as string) || pretty(r.phone as string) || "Unknown",
    sub: [pretty(r.phone as string), r.email as string].filter(Boolean).join(" · "),
    href: thread(r.id as string),
  }));
  for (const c of ghlPeople) {
    const id = `ghl:${c.id}`;
    if (people.some((p) => p.id === id) || people.length >= 8) continue;
    people.push({ id, title: contactName(c) || pretty(c.phone) || "Unknown", sub: [pretty(c.phone), c.email].filter(Boolean).join(" · "), href: thread(id) });
  }
  return {
    people,
    messages: msgs.map((r) => ({ id: r.activity_id as string, title: (r.name as string) || "Text", sub: snippet(r.body as string, q), href: thread(r.buyer_id as string) })),
    documents: docs.map((d) => ({ id: d.id, title: d.address, sub: [d.sellers, d.status].filter(Boolean).join(" · "), href: `/admin/agreements/${d.id}` })),
  };
}
