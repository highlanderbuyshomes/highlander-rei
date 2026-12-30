import { notFound } from "next/navigation";
import { homeByMls, photosFor } from "@/lib/homes/listings";
import { agentBrand, firstName } from "@/lib/homes/portal";
import { buyerByToken } from "@/lib/homes/store";
import { BrandFooter, BrandHeader, ContactBar } from "../../_ui";
import HomeActions from "./HomeActions";

export const dynamic = "force-dynamic";

const daysOn = (iso: string | null) => (iso ? Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86_400_000)) : null);
const money = (n: number | null) => (n == null ? "" : `$${Math.round(n).toLocaleString("en-US")}`);

export default async function HomePage({ params, searchParams }: { params: Promise<{ token: string; mls: string }>; searchParams: Promise<{ preview?: string }> }) {
  const { token, mls: rawMls } = await params;
  const preview = (await searchParams).preview === "1";
  const mls = decodeURIComponent(rawMls);
  const [b, home, brand] = await Promise.all([buyerByToken(token), homeByMls(mls), agentBrand()]);
  if (!b || !home) notFound();
  const photos = (await photosFor([mls]))[mls] ?? [];
  const days = daysOn(home.listDate);
  const full = `${home.address}, ${home.city}, AZ ${home.zip}`;
  const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(full)}`;
  const facts: [string, string][] = [
    ["Type", home.subType],
    ["Year built", home.yearBuilt ? String(home.yearBuilt) : ""],
    ["Lot", home.lotSqft ? `${home.lotSqft.toLocaleString("en-US")} sq ft` : ""],
    ["Pool", home.pool ? "Private pool" : ""],
    ["Price / sq ft", home.price && home.sqft ? `$${Math.round(home.price / home.sqft)}` : ""],
    ["On market", days != null ? (days === 0 ? "Listed today" : `${days} day${days === 1 ? "" : "s"}`) : ""],
    ["Status", home.status === "Coming Soon" ? "Coming soon" : home.status === "Active" ? "For sale" : home.status],
    ["MLS #", home.mls],
  ].filter((f): f is [string, string] => !!f[1]);
  const name = firstName(b.name);

  return (
    <>
      <BrandHeader brand={brand} back={{ href: `/homes/${token}${preview ? "?preview=1" : ""}`, label: "All homes" }} />
      <main className="mx-auto max-w-4xl">
        <div className="relative">
          {photos.length ? (
            <div className="flex aspect-[4/3] snap-x snap-mandatory overflow-x-auto bg-[#ebe8e2] [scrollbar-width:none] sm:mt-6">
              {photos.map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt={i === 0 ? full : `Photo ${i + 1}`} loading={i < 2 ? "eager" : "lazy"} className="h-full w-full shrink-0 snap-center object-cover" />
              ))}
            </div>
          ) : (
            <div className="grid aspect-[4/3] place-items-center bg-[#ebe8e2] text-[12px] uppercase tracking-[0.14em] text-[#1a1a1a]/40 sm:mt-6">Photos coming soon</div>
          )}
          {photos.length > 1 && <span className="pointer-events-none absolute bottom-3 right-3 bg-[#111111]/75 px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-white">{photos.length} photos · swipe</span>}
        </div>

        <div className="px-4 pt-6 sm:px-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="[font-family:var(--font-sc-serif)] text-[44px] leading-none">{money(home.price)}</div>
              <div className="mt-3 text-[15px]">
                {[home.beds != null ? `${home.beds} beds` : null, home.baths != null ? `${home.baths} baths` : null, home.sqft ? `${home.sqft.toLocaleString("en-US")} sq ft` : null].filter(Boolean).join(" · ")}
              </div>
              <a href={map} target="_blank" rel="noopener noreferrer" className="mt-1 block text-[15px] text-[#1a1a1a]/60 underline decoration-[#4bb9d4]/60 underline-offset-4">{full}</a>
            </div>
            <HomeActions token={token} preview={preview} mls={home.mls} saved={b.saved.includes(home.mls)} passed={b.passed.includes(home.mls)} />
          </div>

          <div className="mt-7 grid grid-cols-2 gap-px border border-[#e5e2dc] bg-[#e5e2dc] sm:grid-cols-4">
            {facts.map(([k, v]) => (
              <div key={k} className="bg-[#fafaf8] px-4 py-3.5">
                <div className="text-[10px] uppercase tracking-[0.16em] text-[#4bb9d4]">{k}</div>
                <div className="mt-1 text-[15px]">{v}</div>
              </div>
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

          {home.office && <p className="mt-4 text-[12px] text-[#1a1a1a]/45">Listing courtesy of {home.office}.</p>}
        </div>
      </main>
      <BrandFooter brand={brand} />
      <ContactBar brand={brand} message={`Hi ${brand.first}, it's ${name}. I'd like to see ${home.address} (MLS ${home.mls}).`} />
    </>
  );
}
