"use client";

// The playground index: pick a screen to preview it full width (Desktop) or in a 390px frame (Phone).
import Link from "next/link";
import { useMemo, useState } from "react";
import { HubLogo, HubMark } from "@/app/admin/(protected)/_ui/brand";
import type { Screen } from "../_screens";

type Device = "desktop" | "phone";

export function PlaygroundIndex({ screens }: { screens: Screen[] }) {
  const [device, setDevice] = useState<Device>("desktop");
  const [selected, setSelected] = useState<string>(screens[0].href);
  const groups = useMemo(() => {
    const m = new Map<string, Screen[]>();
    for (const s of screens) m.set(s.group, [...(m.get(s.group) ?? []), s]);
    return [...m];
  }, [screens]);
  const current = screens.find((s) => s.href === selected);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-white">
        <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
          <HubMark className="h-8 w-8 sm:hidden" />
          <HubLogo className="hidden h-7 w-auto sm:block" priority />
          <span aria-hidden className="hidden h-7 w-px bg-line sm:block" />
          <div className="min-w-0">
            <h1 className="text-[15px] font-semibold tracking-tight">Admin playground</h1>
            <p className="truncate text-xs text-muted">Sample data · local only · nothing reaches the database or GHL</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <div role="radiogroup" aria-label="Preview size" className="flex rounded-lg border border-line bg-canvas p-0.5 text-sm">
              {(["desktop", "phone"] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={device === d}
                  onClick={() => setDevice(d)}
                  className={`rounded-md px-3 py-1 font-medium transition-colors ${device === d ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"}`}
                >
                  {d === "desktop" ? "Desktop" : "Phone"}
                </button>
              ))}
            </div>
            {current && (
              <Link href={current.href} target="_blank" className="hidden rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-medium hover:bg-canvas sm:inline-block">
                Open ↗
              </Link>
            )}
          </div>
        </div>
      </header>

      <div className="flex flex-col gap-4 p-4 sm:p-6 xl:flex-row">
        <nav aria-label="Screens" className="grid content-start gap-4 sm:grid-cols-2 xl:w-80 xl:shrink-0 xl:grid-cols-1">
          {groups.map(([group, items]) => (
            <section key={group} className="rounded-xl border border-line bg-white p-3">
              <h2 className="mb-2 px-1 text-xs font-medium uppercase tracking-wide text-muted">{group}</h2>
              <ul className="grid gap-0.5">
                {items.map((s) => {
                  const on = s.href === selected;
                  return (
                    <li key={s.href} className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setSelected(s.href)}
                        aria-current={on ? "true" : undefined}
                        className={`flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors ${on ? "bg-navy/[0.08] font-medium text-navy" : "hover:bg-canvas"}`}
                      >
                        <span className="truncate">{s.label}</span>
                        {s.note && <span className="shrink-0 text-[11px] text-muted">{s.note}</span>}
                      </button>
                      <Link href={s.href} target="_blank" aria-label={`Open ${s.group} ${s.label} in a new tab`} className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-muted hover:bg-canvas hover:text-ink">
                        ↗
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </nav>

        <section className="min-w-0 flex-1">
          <div className="mb-2 flex items-center gap-2 text-sm">
            <span className="font-medium">{current ? `${current.group} · ${current.label}` : ""}</span>
            <code className="truncate text-xs text-muted">{selected}</code>
          </div>
          <div className={`overflow-hidden rounded-xl border border-line bg-white shadow-sm ${device === "phone" ? "mx-auto w-[392px]" : "w-full"}`}>
            <iframe key={`${selected}-${device}`} src={selected} title="Screen preview" className={`block w-full ${device === "phone" ? "h-[844px]" : "h-[calc(100vh-150px)] min-h-[640px]"}`} />
          </div>
        </section>
      </div>
    </div>
  );
}
