/* eslint-disable @next/next/no-img-element -- Satori renders plain <img>, next/image does not apply */
import { ImageResponse } from "next/og";
import { requireAdminApi } from "@/lib/session";
import { grokAuth, graphicSigOk } from "@/lib/fb-deals/grok-auth";
import { BRAND, bedBath, courtesyLine, money, placeLine } from "@/lib/fb-deals/model";
import { findDeal } from "@/lib/fb-deals/store";

// The 1080×1350 post graphic Grok uploads to Facebook. Same layout as FbGraphic in
// app/admin/(protected)/deals/_ui/post-preview.tsx, drawn at s = 1080 / 520.
const W = 1080;
const s = W / 520;
const CYAN = "#4bb9d4";
const NIGHT = "#0a0e1a";

async function dataUri(url: string, max = 6_000_000) {
  try {
    const res = await fetch(url, { cache: "force-cache" });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > max) return null;
    return `data:${res.headers.get("content-type") ?? "image/png"};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

/** A Google font as TTF (Satori can't read woff2; a plain user agent gets TTF links). */
async function googleFont(family: string, weight: number) {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@${weight}`, { cache: "force-cache" })).text();
    const src = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    return src ? await (await fetch(src, { cache: "force-cache" })).arrayBuffer() : null;
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  // A signed link (from Grok's queue) opens without a login, so Grok can attach the picture to a post.
  if (!graphicSigOk(params.get("id") ?? "", params.get("sig")) && !(await requireAdminApi()) && grokAuth(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const deal = await findDeal(params.get("id") ?? "");
  if (!deal) return Response.json({ error: "no such deal" }, { status: 404 });

  const light = deal.style === "light";
  const ink = light ? "#1a1a1a" : "#ffffff";
  const soft = light ? "#777777" : "rgba(255,255,255,0.62)";
  const fade = light ? "250,250,248" : "10,14,26";
  const [cover, logo, exp, serif, sans, sansBold] = await Promise.all([
    deal.cover ? dataUri(deal.cover) : null,
    dataUri(BRAND.logo),
    dataUri(BRAND.expLogo),
    googleFont("Cormorant Garamond", 500),
    googleFont("DM Sans", 500),
    googleFont("DM Sans", 700),
  ]);
  const fonts = [
    serif && { name: "Serif", data: serif, weight: 500 as const, style: "normal" as const },
    sans && { name: "Sans", data: sans, weight: 500 as const, style: "normal" as const },
    sansBold && { name: "Sans", data: sansBold, weight: 700 as const, style: "normal" as const },
  ].filter((f): f is NonNullable<typeof f> => !!f);

  // Logos are drawn as masks so they can be white on Night and dark on Light.
  const mark = (src: string | null, w: number, h: number, color: string) =>
    src ? <div style={{ width: w, height: h, backgroundColor: color, maskImage: `url(${src})`, maskSize: `${w}px ${h}px`, maskRepeat: "no-repeat" }} /> : null;
  const stats: [string, string][] = [
    ["Price", money(deal.price)],
    ["ARV", money(deal.arv)],
    ["Beds/Ba", bedBath(deal)],
    ["Sq ft", deal.sqft?.toLocaleString("en-US") ?? "—"],
  ];
  const widths = [1.15, 1.15, 1, 0.8];
  // Credit the listing agent on the image too: Facebook hides a caption's last lines behind "See more".
  const courtesy = courtesyLine(deal);

  const image = new ImageResponse(
    (
      <div style={{ width: W, height: W * 1.25, display: "flex", position: "relative", background: light ? "#fafaf8" : NIGHT, color: ink, fontFamily: "Sans" }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: W * 1.25 * 0.7, display: "flex", background: "#333" }}>
          {cover && <img src={cover} alt="" width={W} height={W * 1.25 * 0.7} style={{ objectFit: "cover", width: W, height: W * 1.25 * 0.7 }} />}
          <div style={{ position: "absolute", inset: 0, display: "flex", backgroundImage: `linear-gradient(180deg, rgba(${fade},${light ? 0.7 : 0.55}) 0%, rgba(${fade},0) 22%, rgba(${fade},0) 50%, rgba(${fade},${light ? 0.97 : 0.95}) 100%)` }} />
        </div>
        <div style={{ position: "absolute", top: 14 * s, left: 20 * s, display: "flex", alignItems: "center", gap: 10 * s }}>
          {mark(logo, Math.round(54 * s * (1745 / 1287)), Math.round(54 * s), ink)}
          <div style={{ width: 2, height: 34 * s, background: light ? "rgba(0,0,0,0.25)" : "rgba(255,255,255,0.5)" }} />
          {mark(exp, Math.round(22 * s * (277.4 / 144)), Math.round(22 * s), ink)}
        </div>
        <div style={{ position: "absolute", top: 82 * s, left: 20 * s, display: "flex", background: CYAN, color: NIGHT, fontSize: 11 * s, fontWeight: 700, letterSpacing: 0.16 * 11 * s, textTransform: "uppercase", padding: `${6 * s}px ${10 * s}px` }}>{deal.tag}</div>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, display: "flex", flexDirection: "column", padding: `0 ${22 * s}px ${20 * s}px` }}>
          <div style={{ display: "flex", color: CYAN, fontSize: 11 * s, fontWeight: 700, letterSpacing: 0.2 * 11 * s, textTransform: "uppercase" }}>{placeLine(deal)}</div>
          <div style={{ display: "flex", fontFamily: "Serif", fontWeight: 500, fontSize: 36 * s, lineHeight: 1.02, margin: `${8 * s}px 0 ${14 * s}px` }}>{deal.headline}</div>
          <div style={{ display: "flex", gap: 10 * s, borderTop: `2px solid ${light ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.18)"}`, paddingTop: 12 * s }}>
            {stats.map(([label, value], i) => (
              <div key={label} style={{ display: "flex", flexDirection: "column", flexGrow: widths[i], flexBasis: 0, fontSize: 10 * s, letterSpacing: 0.14 * 10 * s, textTransform: "uppercase", color: soft }}>
                <span>{label}</span>
                <span style={{ fontSize: 15 * s, fontWeight: 700, letterSpacing: 0, textTransform: "none", color: ink, marginTop: 2 * s }}>{value}</span>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14 * s, fontSize: 10.5 * s, letterSpacing: 0.14 * 10.5 * s, textTransform: "uppercase", color: light ? "#666666" : "rgba(255,255,255,0.75)" }}>
            <span style={{ display: "flex", gap: 6 }}>
              Text <span style={{ color: ink, fontWeight: 700 }}>{BRAND.phone}</span>
            </span>
            <span>{BRAND.brokerage}</span>
          </div>
          {courtesy && <div style={{ display: "flex", marginTop: 6 * s, fontSize: 9.5 * s, color: soft }}>{courtesy}</div>}
        </div>
      </div>
    ),
    { width: W, height: W * 1.25, fonts: fonts.length ? fonts : undefined },
  );
  if (params.get("download")) image.headers.set("Content-Disposition", `attachment; filename="facebook-${deal.mlsNumber || deal.id}.png"`);
  image.headers.set("Cache-Control", "private, no-store");
  return image;
}
