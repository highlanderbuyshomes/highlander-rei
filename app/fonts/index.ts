import localFont from "next/font/local";

// The site's fonts, kept in the repo (variable WOFF2, Latin) instead of fetched from Google Fonts at build
// time: that fetch kept failing Vercel builds ("next/font/google queries have exactly one entry").
// Cormorant Garamond and DM Sans are SIL Open Font License; Roboto is Apache 2.0.

const cormorant = [
  { path: "./cormorant-garamond.woff2", weight: "300 700", style: "normal" },
  { path: "./cormorant-garamond-italic.woff2", weight: "300 700", style: "italic" },
];

/** Highlander's public pages. */
export const roboto = localFont({ src: [{ path: "./roboto.woff2", weight: "100 900", style: "normal" }], variable: "--font-ui", display: "swap" });

/** The admin. */
export const adminSans = localFont({ src: [{ path: "./dm-sans.woff2", weight: "100 1000", style: "normal" }], variable: "--font-hl-sans", display: "swap" });
export const adminSerif = localFont({ src: cormorant, variable: "--font-hl-serif", display: "swap" });

/** Steven Culebro's buyer pages (stevenculebro.com/homes). */
export const scSerif = localFont({ src: cormorant, variable: "--font-sc-serif", display: "swap" });
export const scSans = localFont({ src: [{ path: "./dm-sans.woff2", weight: "100 1000", style: "normal" }], variable: "--font-sc-sans", display: "swap" });
