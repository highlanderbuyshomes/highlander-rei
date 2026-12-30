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
      <main className="mx-auto max-w-3xl">
        <div className="relative">
          {photos.length ? (
            <div className="flex aspect-[4/3] snap-x snap-mandatory overflow-x-auto bg-[#e9e3d8] [scrollbar-width:none] sm:mt-4 sm:rounded-2xl">
              {photos.map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt={i === 0 ? full : `Photo ${i + 1}`} loading={i < 2 ? "eager" : "lazy"} className="h-full w-full shrink-0 snap-center object-cover" />
              ))}
            </div>
          ) : (
            <div className="grid aspect-[4/3] place-items-center bg-[#e9e3d8] text-sm text-[#8a8478] sm:mt-4 sm:rounded-2xl">Photos coming soon</div>
          )}
          {photos.length > 1 && <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-[12px] font-medium text-white">{photos.length} photos · swipe</span>}
        </div>

        <div className="px-4 pt-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[30px] font-bold leading-none tracking-tight">{money(home.price)}</div>
              <div className="mt-2 text-[16px]">
                {[home.beds != null ? `${home.beds} beds` : null, home.baths != null ? `${home.baths} baths` : null, home.sqft ? `${home.sqft.toLocaleString("en-US")} sq ft` : null].filter(Boolean).join(" · ")}
              </div>
              <a href={map} target="_blank" rel="noopener noreferrer" className="mt-1 block text-[15px] text-[#6b6f76] underline decoration-[#d9d1c3] underline-offset-4">{full}</a>
            </div>
            <HomeActions token={token} preview={preview} mls={home.mls} saved={b.saved.includes(home.mls)} passed={b.passed.includes(home.mls)} />
          </div>

          <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-[#e6e0d6] bg-[#e6e0d6]">
            {facts.map(([k, v]) => (
              <div key={k} className="bg-white px-4 py-3">
                <div className="text-[11px] font-medium uppercase tracking-wide text-[#8a8f96]">{k}</div>
                <div className="mt-0.5 text-[15px] font-medium">{v}</div>
              </div>
            ))}
          </div>

          {home.remarks && (
            <section className="mt-6">
              <h2 className="text-[17px] font-semibold">About this home</h2>
              <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-[#3d424a]">{home.remarks}</p>
            </section>
          )}

          <section className="mt-6 rounded-2xl bg-[#1b2a41] p-5 text-white">
            <div className="font-serif text-[20px]">Want to see it?</div>
            <p className="mt-1 text-[14px] leading-relaxed text-white/80">I can usually get you in within a day or two. Text or call me and we&apos;ll set up a time.</p>
            {brand.phone && (
              <div className="mt-4 flex gap-2">
                <a href={`sms:${brand.phone.replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(`Hi ${brand.first}, it's ${name}. I'd like to see ${home.address} (MLS ${home.mls}).`)}`} className="flex h-12 flex-1 items-center justify-center rounded-xl bg-white text-[15px] font-semibold text-[#1b2a41]">Text {brand.first}</a>
                <a href={`tel:${brand.phone.replace(/[^\d+]/g, "")}`} className="flex h-12 flex-1 items-center justify-center rounded-xl border border-white/30 text-[15px] font-semibold">Call</a>
              </div>
            )}
          </section>

          {home.office && <p className="mt-4 text-[12px] text-[#8a8f96]">Listing courtesy of {home.office}.</p>}
        </div>
      </main>
      <BrandFooter brand={brand} />
      <ContactBar brand={brand} message={`Hi ${brand.first}, it's ${name}. I'd like to see ${home.address} (MLS ${home.mls}).`} />
    </>
  );
}
