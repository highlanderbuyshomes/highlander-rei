import { notFound } from "next/navigation";
import { homesFor, photosFor } from "@/lib/homes/listings";
import { agentBrand, buyerRecord, firstName, searchOf } from "@/lib/homes/portal";
import { searchReady } from "@/lib/homes/search";
import { buyerByToken, searchTitle } from "@/lib/homes/store";
import { BrandFooter, BrandHeader, ContactBar } from "../_ui";
import HomeFeed, { type FeedHome } from "./HomeFeed";

export const dynamic = "force-dynamic";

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
  ].filter((c): c is string => !!c);
}

export default async function HomesPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ preview?: string }> }) {
  const { token } = await params;
  const preview = (await searchParams).preview === "1";
  const b = await buyerByToken(token);
  if (!b) notFound();
  const [rec, brand] = await Promise.all([buyerRecord(b.id), agentBrand()]);
  const search = rec ? searchOf(rec) : null;
  const homes = search && searchReady(search) ? await homesFor(search, { limit: 200 }) : [];
  const photos = await photosFor(homes.map((h) => h.mls));
  const feed: FeedHome[] = homes.map((h) => ({ ...h, photos: (photos[h.mls] ?? []).slice(0, 6) }));
  const name = firstName(rec?.name ?? b.name);

  return (
    <>
      <BrandHeader brand={brand} />
      {preview && <div className="bg-[#fff4d6] px-4 py-2 text-center text-[13px] text-[#7a5a00]">Preview: what {rec?.name ?? b.name} sees. Your taps here aren&apos;t saved or counted.</div>}
      <main className="mx-auto max-w-5xl px-4 pt-6">
        <p className="text-[13px] font-medium tracking-wide text-[#a8834f]">YOUR HOME SEARCH</p>
        <h1 className="mt-1 text-[28px] font-bold leading-tight tracking-tight sm:text-4xl">Hi {name}, here are your homes.</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-[#4a4f57]">
          Every home for sale that fits what you told me, updated through the day. Tap the heart on the ones you like and I&apos;ll line up showings.
        </p>
        {search && (
          <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
            {chips(search).map((c) => (
              <span key={c} className="shrink-0 rounded-full border border-[#e6e0d6] bg-white px-3 py-1.5 text-[13px] text-[#1b2a41]">{c}</span>
            ))}
          </div>
        )}
        {search ? <span className="sr-only">{searchTitle(search)}</span> : null}
        <HomeFeed token={token} preview={preview} homes={feed} initialSaved={b.saved} initialPassed={b.passed} agentFirst={brand.first} />
      </main>
      <BrandFooter brand={brand} />
      <ContactBar brand={brand} message={`Hi ${brand.first}, it's ${name}. I'd like to see some of the homes you sent me.`} />
    </>
  );
}
