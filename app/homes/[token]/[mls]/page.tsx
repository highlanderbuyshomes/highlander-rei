import { notFound } from "next/navigation";
import { homeByMls, photosFor } from "@/lib/homes/listings";
import { photoUrl } from "@/lib/homes/photo";
import { agentBrand, firstName } from "@/lib/homes/portal";
import { buyerByToken } from "@/lib/homes/store";
import { stateFor } from "@/lib/homes/visitor";
import { BrandFooter, BrandHeader, ContactBar } from "../../_ui";
import HomeActions from "./HomeActions";
import Gallery from "../../Gallery";
import { daysListed, marketLine } from "@/lib/homes/format";

export const dynamic = "force-dynamic";

const money = (n: number | null) => (n == null ? "" : `$${Math.round(n).toLocaleString("en-US")}`);

export default async function HomePage({ params, searchParams }: { params: Promise<{ token: string; mls: string }>; searchParams: Promise<{ preview?: string }> }) {
  const { token, mls: rawMls } = await params;
  const preview = (await searchParams).preview === "1";
  const mls = decodeURIComponent(rawMls);
  const [b, home, brand] = await Promise.all([buyerByToken(token), homeByMls(mls), agentBrand()]);
  if (!b || !home) notFound();
  const me = await stateFor(token, b);
  const photos = ((await photosFor([mls]))[mls] ?? []).map((u) => photoUrl(u, 1200));
  const days = daysListed(home);
  const full = `${home.address}, ${home.city}, AZ ${home.zip}`;
  const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(full)}`;
  const facts: [string, string][] = [
    ["Type", home.subType],
    ["Year built", home.yearBuilt ? String(home.yearBuilt) : ""],
    ["Lot", home.lotSqft ? `${home.lotSqft.toLocaleString("en-US")} sq ft` : ""],
    ["Stories", home.stories ? String(home.stories) : ""],
    ["Garage", home.garage ? `${home.garage} car` : ""],
    ["Pool", home.pool ? "Private pool" : "No pool"],
    ["HOA", home.hoaMonthly ? `${money(home.hoaMonthly)} / mo` : "None listed"],
    ["Land", home.landLease ? (home.lotRent ? `Lot rent ${money(home.lotRent)} / mo` : "Lot rent") : /mobile|mfg|manufactured|modular/i.test(home.subType) ? "Owned with the home" : ""],
    ["Price / sq ft", home.price && home.sqft ? `$${Math.round(home.price / home.sqft)}` : ""],
    ["On market", home.status === "Coming Soon" ? marketLine(home) : days != null ? (days === 0 ? "Listed today" : `${days} day${days === 1 ? "" : "s"}`) : ""],
    ["Status", home.status === "Coming Soon" ? "Coming soon" : home.status === "Active" ? "For sale" : home.status],
  ].filter((f): f is [string, string] => !!f[1]);
  const name = firstName(b.name);

  return (
    <>
      <BrandHeader brand={brand} back={{ href: `/homes/${token}${preview ? "?preview=1" : ""}`, label: "All homes" }} />
      <main className="mx-auto max-w-4xl">
        <div className="relative">
          {/* Rounded corners and a soft shadow lift the photo off the page. */}
          <div className="px-4 pt-4 sm:px-0 sm:pt-8">
            <div className="aspect-[3/2] w-full overflow-hidden rounded-[10px] shadow-[0_24px_50px_-28px_rgba(10,14,26,0.55)]"><Gallery photos={photos} alt={full} eager variant="hero" /></div>
          </div>
        </div>

        <div className="px-4 pt-6 sm:px-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="[font-family:var(--font-sc-serif)] text-[44px] leading-none">{money(home.price)}</div>
              <div className="mt-3 text-[15px]">
                {[home.beds != null ? `${home.beds} beds` : null, home.baths != null ? `${home.baths} bath${home.baths === 1 ? "" : "s"}` : null, home.sqft ? `${home.sqft.toLocaleString("en-US")} sq ft` : null].filter(Boolean).join(" · ")}
              </div>
              <a href={map} target="_blank" rel="noopener noreferrer" className="mt-1 block text-[15px] text-[#1a1a1a]/60 underline decoration-[#4bb9d4]/60 underline-offset-4">{full}</a>
            </div>
            <HomeActions token={token} preview={preview} mls={home.mls} saved={me.saved.includes(home.mls)} passed={me.passed.includes(home.mls)} optedIn={me.optedIn} agentFirst={brand.first} address={full} />
          </div>

          <div className="mt-7 grid grid-cols-2 gap-px border border-[#e5e2dc] bg-[#e5e2dc] sm:grid-cols-5">
            {facts.map(([k, v]) => (
              <div key={k} className="bg-[#fafaf8] px-4 py-3.5">
                <div className="text-[10px] uppercase tracking-[0.16em] text-[#4bb9d4]">{k}</div>
                <div className="mt-1 text-[15px]">{v}</div>
              </div>
            ))}
            {/* Blank cells finish the last row: 2 columns on phones, 5 wider. */}
            {Array.from({ length: Math.max(facts.length % 2, (5 - (facts.length % 5)) % 5) }, (_, i) => (
              <div key={`pad${i}`} aria-hidden className={`bg-[#fafaf8] ${i < facts.length % 2 ? "" : "hidden"} ${i < (5 - (facts.length % 5)) % 5 ? "sm:block" : "sm:hidden"}`} />
            ))}
          </div>

          {home.remarks && (
            <section className="mt-10">
              <h2 className="[font-family:var(--font-sc-serif)] text-[32px] leading-tight">About this <em className="font-light">home.</em></h2>
              <p className="mt-3 whitespace-pre-line text-[15px] leading-[1.75] text-[#1a1a1a]/75">{home.remarks}</p>
            </section>
          )}

          <section className="mt-10 bg-[#0a0e1a] px-6 py-8 text-white">
            <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.18em] text-[#4bb9d4]"><span className="h-px w-9 bg-[#4bb9d4]" />Private showing</div>
            <div className="mt-3 [font-family:var(--font-sc-serif)] text-[34px] leading-tight">Want to see it? <em className="font-light">Let&apos;s go.</em></div>
            <p className="mt-2 text-[14px] leading-relaxed text-white/70">I can usually get you in within a day or two. Text or call me and we&apos;ll set up a time.</p>
            {brand.phone && (
              <div className="mt-4 flex gap-2">
                <a href={`sms:${brand.phone.replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(`Hi ${brand.first}, it's ${name}. I'd like to see ${home.address} (MLS ${home.mls}).`)}`} className="flex h-12 flex-1 items-center justify-center bg-[#4bb9d4] text-[12px] uppercase tracking-[0.16em] text-[#0a0e1a]">Text {brand.first}</a>
                <a href={`tel:${brand.phone.replace(/[^\d+]/g, "")}`} className="flex h-12 flex-1 items-center justify-center border border-white/35 text-[12px] uppercase tracking-[0.16em]">Call</a>
              </div>
            )}
          </section>

          <p className="mt-4 text-[12px] text-[#1a1a1a]/45">{home.office ? `Listing courtesy of ${home.office} · ` : ""}MLS #{home.mls}</p>
        </div>
      </main>
      <BrandFooter brand={brand} />
      <ContactBar brand={brand} message={`Hi ${brand.first}, it's ${name}. I'd like to see ${home.address} (MLS ${home.mls}).`} />
    </>
  );
}
