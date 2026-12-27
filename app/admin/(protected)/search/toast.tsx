"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

type Toast = { id: number; text: string; error: boolean };
let items: Toast[] = [];
let next = 1;
const subs = new Set<(t: Toast[]) => void>();
const emit = () => subs.forEach((f) => f(items));

/** A short notice at the bottom of the screen that fades after a few seconds. */
export function notify(text: string, error = false) {
  const t = { id: next++, text, error };
  items = [...items.slice(-2), t];
  emit();
  setTimeout(() => {
    items = items.filter((x) => x.id !== t.id);
    emit();
  }, error ? 6000 : 3500);
}

export function Toaster() {
  const [list, setList] = useState<Toast[]>([]);
  useEffect(() => {
    subs.add(setList);
    return () => {
      subs.delete(setList);
    };
  }, []);
  if (!list.length) return null;
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[300] flex flex-col items-center gap-2 px-4">
      {list.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`pointer-events-auto flex max-w-md items-center gap-2 rounded-full px-4 py-2 text-sm font-medium shadow-[0_10px_30px_-10px_rgba(0,0,0,0.45)] ${t.error ? "bg-red-600 text-white" : "bg-ink text-white"}`}
        >
          <span aria-hidden>{t.error ? "!" : "✓"}</span>
          {t.text}
        </div>
      ))}
    </div>,
    document.body,
  );
}
