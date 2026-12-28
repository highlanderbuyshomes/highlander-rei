"use client";

import { useEffect, useState } from "react";
import type { FbStatus } from "@/lib/fb-deals/model";
import { STATUS_LABEL } from "@/lib/fb-deals/model";
import { packagedListings, type ListingSeed } from "../actions";
import { PackageDrawer } from "./package-drawer";
import { FacebookGlyph } from "./post-preview";

// One fetch of "which listings are packaged" for every button on the page.
let shared: Promise<Record<string, FbStatus>> | null = null;
const listeners = new Set<(m: Record<string, FbStatus>) => void>();
let latest: Record<string, FbStatus> = {};
function usePackaged() {
  const [map, setMap] = useState(latest);
  useEffect(() => {
    listeners.add(setMap);
    shared ??= packagedListings().catch(() => ({}));
    void shared.then((m) => {
      latest = { ...m, ...latest };
      listeners.forEach((l) => l(latest));
    });
    return () => {
      listeners.delete(setMap);
    };
  }, []);
  return map;
}
function markPackaged(listingId: string, status: FbStatus) {
  latest = { ...latest, [listingId]: status };
  listeners.forEach((l) => l(latest));
}

/** The Facebook icon on a Deal Search listing: opens Package for Facebook. A dot means it's packaged. */
export function FbPackageButton({ seed, className = "", label }: { seed: ListingSeed; className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const status = usePackaged()[seed.listingId];
  const tip = status ? `Facebook: ${STATUS_LABEL[status]}. Open package` : "Package for Facebook";
  return (
    <>
      <button type="button" className={`${className} relative !text-[#1877f2]`} title={tip} aria-label={tip} onClick={() => setOpen(true)}>
        <FacebookGlyph className={label ? "h-3.5 w-3.5" : "h-[18px] w-[18px]"} />
        {label && <span>{status ? `Facebook · ${STATUS_LABEL[status]}` : label}</span>}
        {!label && status && <span className={`absolute right-0.5 top-0.5 h-2 w-2 rounded-full ring-2 ring-white ${status === "posted" ? "bg-teal-500" : status === "queued" ? "bg-navy" : "bg-muted"}`} />}
      </button>
      {open && <PackageDrawer seed={seed} onClose={() => setOpen(false)} onSaved={(d) => markPackaged(d.listingId, d.status)} />}
    </>
  );
}
