/* eslint-disable @next/next/no-img-element -- listing photos and brand logos are remote, any host */
import { BRAND, bedBath, courtesyLine, money, placeLine, type FbDeal } from "@/lib/fb-deals/model";

export type PostFields = Pick<FbDeal, "style" | "tag" | "headline" | "caption" | "cover" | "city" | "area" | "address" | "hideAddress" | "price" | "arv" | "beds" | "baths" | "sqft"> & Partial<Pick<FbDeal, "listingAgent" | "permission">>;

const SERIF = "var(--font-hl-serif), 'Cormorant Garamond', Georgia, serif";
const CYAN = "#4bb9d4";
const NIGHT = "#0a0e1a";

/**
 * The branded 4:5 graphic (1080×1350 on Facebook), drawn at `width` px. Mirrors the PNG the
 * /api/fb-deals/graphic route renders for Grok, so what you see here is what gets posted.
 */
export function FbGraphic({ post, width }: { post: PostFields; width: number }) {
  const s = width / 520;
  const light = post.style === "light";
  const ink = light ? "#1a1a1a" : "#fff";
  const soft = light ? "#777" : "rgba(255,255,255,.62)";
  const fade = light ? "250,250,248" : "10,14,26";
  const courtesy = courtesyLine({ listingAgent: post.listingAgent ?? null, permission: post.permission ?? null });
  const stats: [string, string][] = [
    ["Price", money(post.price)],
    ["ARV", money(post.arv)],
    ["Beds/Ba", bedBath(post)],
    ["Sq ft", post.sqft?.toLocaleString("en-US") ?? "—"],
  ];
  return (
    <div className="relative overflow-hidden" style={{ width, height: width * 1.25, background: light ? "#fafaf8" : NIGHT, color: ink, fontFamily: "var(--font-hl-sans), system-ui, sans-serif" }}>
      <div className="absolute inset-x-0 top-0 bg-[#333] bg-cover bg-center" style={{ bottom: "30%", backgroundImage: post.cover ? `url("${post.cover}")` : undefined }}>
        {!post.cover && <div className="grid h-full place-items-center text-white/40" style={{ fontSize: 14 * s }}>No photo picked</div>}
        <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, rgba(${fade},${light ? 0.7 : 0.55}) 0%, rgba(${fade},0) 22%, rgba(${fade},0) 50%, rgba(${fade},${light ? 0.97 : 0.95}) 100%)` }} />
      </div>
      <div className="absolute flex items-center" style={{ top: 14 * s, left: 20 * s, gap: 10 * s }}>
        <img src={BRAND.logo} alt="Steven Culebro Real Estate" style={{ height: 54 * s, filter: light ? undefined : "brightness(0) invert(1)" }} />
        <span style={{ width: 1, height: 34 * s, background: light ? "rgba(0,0,0,.25)" : "rgba(255,255,255,.5)" }} />
        <img src={BRAND.expLogo} alt="eXp Realty" style={{ height: 22 * s, filter: light ? "brightness(0)" : undefined }} />
      </div>
      <div className="absolute font-bold uppercase" style={{ top: 82 * s, left: 20 * s, background: CYAN, color: NIGHT, fontSize: 11 * s, letterSpacing: "0.16em", padding: `${6 * s}px ${10 * s}px` }}>
        {post.tag}
      </div>
      <div className="absolute inset-x-0 bottom-0" style={{ padding: `0 ${22 * s}px ${20 * s}px` }}>
        <div className="truncate font-semibold uppercase" style={{ color: CYAN, fontSize: 11 * s, letterSpacing: "0.2em" }}>
          {placeLine(post)}
        </div>
        <div style={{ fontFamily: SERIF, fontWeight: 500, fontSize: 36 * s, lineHeight: 1.02, margin: `${8 * s}px 0 ${14 * s}px` }}>{post.headline || " "}</div>
        <div className="grid" style={{ gridTemplateColumns: "1.15fr 1.15fr 1fr .8fr", gap: 10 * s, borderTop: `1px solid ${light ? "rgba(0,0,0,.12)" : "rgba(255,255,255,.18)"}`, paddingTop: 12 * s }}>
          {stats.map(([label, value]) => (
            <div key={label} className="uppercase" style={{ fontSize: 10 * s, letterSpacing: "0.14em", color: soft }}>
              {label}
              <b className="block whitespace-nowrap font-semibold normal-case" style={{ fontSize: 15 * s, letterSpacing: 0, color: ink, marginTop: 2 * s }}>
                {value}
              </b>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between whitespace-nowrap uppercase" style={{ marginTop: 14 * s, fontSize: 10.5 * s, letterSpacing: "0.14em", color: light ? "#666" : "rgba(255,255,255,.75)" }}>
          <span>
            Text <b style={{ color: ink }}>{BRAND.phone}</b>
          </span>
          <span>{BRAND.brokerage}</span>
        </div>
        {courtesy && (
          <div className="truncate" style={{ marginTop: 6 * s, fontSize: 9.5 * s, color: soft }}>
            {courtesy}
          </div>
        )}
      </div>
    </div>
  );
}

/** The post as it shows in a Facebook feed: header, caption (cut at "See more" unless `full`), graphic, actions. */
export function FbPost({ post, width, full = false, byline = "Just now · 🌐", className = "" }: { post: PostFields; width: number; full?: boolean; byline?: string; className?: string }) {
  const cut = !full && post.caption.length > 220;
  return (
    <div className={`overflow-hidden bg-white text-[#050505] ${className}`} style={{ width, fontFamily: "Helvetica, Arial, sans-serif" }}>
      <div className="flex items-center gap-2.5 px-3.5 pb-2 pt-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#e4e4e0] bg-[#fafaf8]">
          <img src={BRAND.logo} alt="" className="h-6" />
        </span>
        <div className="min-w-0">
          <b className="block text-[15px]">{BRAND.name}</b>
          <small className="block text-xs text-[#65676b]">{byline}</small>
        </div>
      </div>
      <div className="whitespace-pre-wrap px-3.5 pb-2.5 text-[15px] leading-[1.35]">
        {cut ? post.caption.slice(0, 220) : post.caption}
        {cut && <span className="text-[#65676b]">… See more</span>}
      </div>
      <FbGraphic post={post} width={width} />
      <div className="mx-3.5 flex justify-around border-t border-[#ced0d4] py-1.5 text-sm font-semibold text-[#65676b]">
        <span>Like</span>
        <span>Comment</span>
        <span>Share</span>
      </div>
    </div>
  );
}

export const FacebookGlyph = ({ className = "h-4 w-4" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
    <path d="M14 8h3V4h-3c-2.8 0-4.5 1.8-4.5 4.6V11H7v4h2.5v9h4v-9h3l.5-4h-3.5V8.8c0-.5.3-.8.5-.8z" />
  </svg>
);
