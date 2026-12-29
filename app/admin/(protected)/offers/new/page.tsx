import { redirect } from "next/navigation";

// Submit an Offer moved to E-Sign → Generate Offer; old links and bookmarks land there.
export default async function OldOfferPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const qs = new URLSearchParams(Object.entries(await searchParams).filter((e): e is [string, string] => typeof e[1] === "string")).toString();
  redirect(`/admin/agreements/generate${qs ? `?${qs}` : ""}`);
}
