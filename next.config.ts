import type { NextConfig } from "next";
import { withMicrofrontends } from "@vercel/microfrontends/next/config";

const nextConfig: NextConfig = {
  // Phones on the same Wi-Fi can open `next dev` (e.g. DEV_ORIGINS=192.168.1.20). Dev only; unset, nothing changes.
  ...(process.env.DEV_ORIGINS ? { allowedDevOrigins: process.env.DEV_ORIGINS.split(",").map((o) => o.trim()) } : {}),
  outputFileTracingIncludes: {
    "/api/agreements/sign": ["./public/fonts/Satisfy-Regular.ttf"],
    // Offer packets type signatures and initials in this font (PDF download and Email to listing agent).
    "/admin/offers/**": ["./public/fonts/Satisfy-Regular.ttf"],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
      // Buyers' home pages are also served at stevenculebro.com/homes/… (that site forwards them here),
      // so their save / not-for-me taps arrive from that origin.
      allowedOrigins: ["stevenculebro.com", "www.stevenculebro.com"],
    },
  },
  serverExternalPackages: ["@react-pdf/renderer"],
  async headers() {
    return [
      // The push-alert service worker: always fetch the latest, and never cache it.
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
      { source: "/admin.webmanifest", headers: [{ key: "Content-Type", value: "application/manifest+json" }] },
    ];
  },
  async redirects() {
    return [
      // Offers and Our Buyers left the menu; Pipeline (Sellers · Buyers · Agent Outreach · Investors) took over.
      // Exact paths only: the Offers sub-pages (new, inventory) stay where they are.
      { source: "/admin/offers", destination: "/admin/pipeline", permanent: false },
      { source: "/admin/buyers", destination: "/admin/pipeline", permanent: false },
    ];
  },
  async rewrites() {
    return [
      // Exact-match rule first: "/admin/dialer/app/:path*" rewrites a bare
      // "/admin/dialer/app" request to ".../admin/dialer/app/" (trailing
      // slash from the literal destination string), which the origin then
      // 308s back to "/admin/dialer/app" — an infinite redirect loop through
      // this proxy. This rule short-circuits that case before the wildcard
      // rule can match it. Note: proxy.ts has explicit bypasses for this
      // app's webhook/login/logout paths — keep those in sync with any new
      // externally-called routes added here.
      {
        source: "/admin/dialer/app",
        destination: "https://coldcalldogs-io.vercel.app/admin/dialer/app",
      },
      {
        source: "/admin/dialer/app/:path*",
        destination: "https://coldcalldogs-io.vercel.app/admin/dialer/app/:path*",
      },
    ];
  },
};

export default withMicrofrontends(nextConfig);
