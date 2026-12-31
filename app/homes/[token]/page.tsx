import { notFound } from "next/navigation";
import { homesFor, photosFor } from "@/lib/homes/listings";
import { stateFor } from "@/lib/homes/visitor";
import { photoUrl } from "@/lib/homes/photo";
import { agentBrand, buyerRecord, firstName, searchOf } from "@/lib/homes/portal";
import { searchReady } from "@/lib/homes/search";
import { buyerByToken, searchTitle } from "@/lib/homes/store";
import { BrandFooter, BrandHeader, ContactBar, Eyebrow } from "../_ui";
import HomeFeed, { type FeedHome } from "./HomeFeed";

export const dynamic = "force-dynamic";

const TYPE_LABEL = { house: "Houses", townhouse: "Townhomes", condo: "Condos", mobile: "Mobile homes" } as const;
const k = (n: number) => `$${n.toLocaleString("en-US")}`;
/** "Lot rent $500–$800/mo", "Owns the land": only for a search that includes mobile homes. */
function landChip(s: ReturnType<typeof searchOf>): string | null {
  if (!s.types.includes("mobile")) return null;
  if (s.land === "owned") return "Owns the land";
  const lo = s.lotRentMin, hi = s.lotRentMax;
  const rent = lo != null && hi != null ? `${k(lo)}–${k(hi)}/mo` : hi != null ? `up to ${k(hi)}/mo` : lo != null ? `${k(lo)}+/mo` : "";
  if (s.land === "lot_rent") return `Lot rent${rent ? ` ${rent}` : ""}`;
  return rent ? `Lot rent ${rent} OK` : null;
}

function chips(s: ReturnType<typeof searchOf>): string[] {
  return [
    ...s.cities,
    ...s.counties.map((c) => `${c} County`),
    ...s.zips,
    s.bedsMin ? `${s.bedsMin}+ beds` : null,
    s.bathsMin ? `${s.bathsMin}+ baths` : null,
    s.sqftMin ? `${s.sqftMin.toLocaleString("en-US")}+ sq ft` : null,
    s.sqftMax ? `Up to ${s.sqftMax.toLocaleString("en-US")} sq ft` : null,
    s.priceMin ? `From $${Math.round(s.priceMin / 1000)}K` : null,
    s.priceMax ? `Up to $${Math.round(s.priceMax / 1000)}K` : null,
    s.yearMin ? `Built ${s.yearMin}+` : null,
    ...s.types.map((t) => TYPE_LABEL[t]),
    landChip(s),
  ].filter((c): c is string => !!c);
}

export default async function HomesPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ preview?: string }> }) {
  const { token } = await params;
  const preview = (await searchParams).preview === "1";
  const b = await buyerByToken(token);
  if (!b) notFound();
  const [rec, brand, me] = await Promise.all([buyerRecord(b.id), agentBrand(), stateFor(token, b)]);
  const search = rec ? searchOf(rec, b) : null;
  const homes = search && searchReady(search) ? await homesFor(search, { limit: 200 }) : [];
  const photos = await photosFor(homes.map((h) => h.mls));
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const feed: FeedHome[] = homes.map(({ remarks, latitude, longitude, ...h }) => ({ ...h, photos: (photos[h.mls] ?? []).slice(0, 6).map((u) => photoUrl(u, 800)) }));
  const name = firstName(rec?.name ?? b.name);

  return (
    <>
      <BrandHeader brand={brand} />
      {preview && <div className="bg-[#4bb9d4] px-4 py-2 text-center text-[12px] tracking-wide text-[#0a0e1a]">Preview: what {rec?.name ?? b.name} sees. Your taps here aren&apos;t saved or counted.</div>}
      <section className="bg-[#f4f2ee]">
        <div className="mx-auto max-w-6xl px-4 pb-8 pt-9 sm:px-6 sm:pb-12 sm:pt-14">
          <Eyebrow>Your private home search</Eyebrow>
          <h1 className="mt-4 [font-family:var(--font-sc-serif)] text-[44px] font-normal leading-[1.02] tracking-[-0.01em] sm:text-[68px]">
            Homes for you, <em className="font-light">{name}.</em>
          </h1>
          <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-[#1a1a1a]/70">
            Every home for sale that fits what you told me, updated through the day. Tap the heart on the ones you like and I&apos;ll line up showings.
          </p>
          {search && (
            <div className="mt-6 flex flex-wrap gap-2">
              {chips(search).map((c) => (
                <span key={c} className="border border-[#1a1a1a]/15 bg-[#fafaf8] px-3 py-1.5 text-[11px] uppercase tracking-[0.1em] text-[#1a1a1a]/80">{c}</span>
              ))}
            </div>
          )}
        </div>
      </section>
      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        {search ? <span className="sr-only">{searchTitle(search)}</span> : null}
        <HomeFeed token={token} preview={preview} homes={feed} initialSaved={me.saved} initialPassed={me.passed} optedIn={me.optedIn} agentFirst={brand.first} />
      </main>
      <BrandFooter brand={brand} />
      <ContactBar brand={brand} message={`Hi ${brand.first}, it's ${name}. I'd like to see some of the homes you sent me.`} />
    </>
  );
}
