import Link from "next/link";
import { notFound } from "next/navigation";

/** Dev-only: one playground screen inside a 390px phone frame. */
export default async function PhonePage({ searchParams }: { searchParams: Promise<{ src?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { src = "/playground/dashboard" } = await searchParams;
  const safe = src.startsWith("/playground/") ? src : "/playground/dashboard";
  return (
    <div className="flex min-h-screen flex-col items-center gap-4 bg-canvas py-6">
      <Link href={safe} className="rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-medium text-ink hover:bg-canvas">
        ← Back to desktop
      </Link>
      <div className="overflow-hidden rounded-[2rem] border-[10px] border-ink bg-white shadow-xl">
        <iframe src={safe} title="Phone preview" className="block h-[844px] w-[390px]" />
      </div>
    </div>
  );
}
