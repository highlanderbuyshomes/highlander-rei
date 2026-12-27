"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Info } from "lucide-react";

/** "Why it surfaced" as one info icon; hover or focus shows the reasons in a card above the table. */
export function ReasonInfo({ reasons }: { reasons: string[] }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; up: boolean } | null>(null);
  const list = reasons.length ? reasons : ["Needs more data"];

  const show = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const up = r.bottom + 220 > window.innerHeight;
    setPos({ left: Math.min(Math.max(8, r.left + r.width / 2 - 130), window.innerWidth - 268), top: up ? r.top - 8 : r.bottom + 8, up });
  };
  const hide = () => setPos(null);

  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-label={`Why it surfaced: ${list.join(", ")}`}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        className="inline-flex items-center gap-1.5 rounded-full border border-[#e8e7e2] bg-white py-1 pl-1.5 pr-2.5 text-[11px] font-semibold text-[#4f675b] transition-colors hover:border-[#cfcec8] hover:text-[#0f1d16]"
      >
        <Info size={14} aria-hidden />
        {reasons.length ? `${reasons.length} signal${reasons.length === 1 ? "" : "s"}` : "No data"}
      </button>
      {pos &&
        createPortal(
          <div
            role="tooltip"
            style={{ left: pos.left, top: pos.top, transform: pos.up ? "translateY(-100%)" : undefined }}
            className="pointer-events-none fixed z-[200] w-[260px] rounded-xl border border-[#e8e7e2] bg-white p-3 text-left shadow-[0_16px_40px_-12px_rgba(17,17,16,0.3)]"
          >
            <div className="mb-2 text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#8a928e]">Why it surfaced</div>
            <ul className="grid gap-1.5">
              {list.map((r) => (
                <li key={r} className="flex gap-2 text-[12.5px] leading-snug text-[#25342d]">
                  <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#047c43]" />
                  {r}
                </li>
              ))}
            </ul>
          </div>,
          document.body,
        )}
    </>
  );
}
