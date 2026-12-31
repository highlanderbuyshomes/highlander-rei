// MLS photos come as 2048px originals (about 1.8 MB each, seconds apiece on a phone). Pages and emails ask
// for them through /homes/photo, which shrinks them once and lets Vercel's CDN keep the small copy.

/** Hosts the photo route will fetch from (the MLS photo CDNs), so it can't be used to fetch anything else. */
export const PHOTO_HOSTS = [/(^|\.)flexmls\.cloud$/, /(^|\.)sparkplatform\.com$/, /(^|\.)flexmls\.com$/];
export const PHOTO_WIDTHS = [480, 800, 1200] as const;
export type PhotoWidth = (typeof PHOTO_WIDTHS)[number];

export function photoHostOk(u: string): boolean {
  try {
    const url = new URL(u);
    return url.protocol === "https:" && PHOTO_HOSTS.some((h) => h.test(url.hostname));
  } catch {
    return false;
  }
}

/** The small copy of an MLS photo. `base` makes it absolute (emails); pages use the relative path. */
export function photoUrl(src: string, w: PhotoWidth, base = ""): string {
  return photoHostOk(src) ? `${base}/homes/photo?w=${w}&u=${encodeURIComponent(src)}` : src;
}
