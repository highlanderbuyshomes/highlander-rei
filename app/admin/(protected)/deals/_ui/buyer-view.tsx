"use client";

import { useEffect } from "react";
import { BRAND } from "@/lib/fb-deals/model";
import { btnSecondary } from "../../_ui/look";
import { FbPost, type PostFields } from "./post-preview";

/** The post on a phone, in a Facebook group feed, with a sample comment and Grok's reply. */
export function BuyerView({ post, onClose }: { post: PostFields; onClose: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center p-4">
      <div className="absolute inset-0 bg-[#0a0e1a]/65 backdrop-blur-[3px]" onClick={onClose} />
      <div className="relative flex items-center gap-10">
        <div className="relative flex h-[min(820px,92vh)] w-[390px] flex-col overflow-hidden rounded-[44px] border-[10px] border-[#111] bg-[#f0f2f5] shadow-[0_30px_80px_rgba(0,0,0,.45)]">
          <div className="absolute left-1/2 top-2 z-10 h-7 w-28 -translate-x-1/2 rounded-full bg-[#111]" />
          <div className="flex items-center justify-between border-b border-[#ddd] bg-white px-4 pb-2.5 pt-12">
            <b className="font-[Helvetica,Arial,sans-serif] text-[26px] tracking-[-1px] text-[#1877f2]">facebook</b>
          </div>
          <div className="flex-1 overflow-y-auto">
            <div className="bg-white px-3.5 pt-2.5 font-[Helvetica,Arial,sans-serif] text-[13px] text-[#65676b]">
              Posted in <b className="text-[#050505]">Phoenix Real Estate Investors</b>
            </div>
            <FbPost post={post} width={370} full byline={`${BRAND.name} · 2m · Group`} />
            <div className="bg-white px-3.5 pb-4 font-[Helvetica,Arial,sans-serif]">
              <Comment initials="MW" color="#3b82f6" name="Marcus Webb" text="Still available? Cash buyer, can close in 10 days." meta="1m" />
              <Comment initials="SC" color="#0a0e1a" name={BRAND.name} text={`Yes it is, Marcus! It's near ${post.area}. Text me at ${BRAND.phone} and I'll send the address, photos and numbers.`} meta="Just now" reply />
            </div>
          </div>
        </div>
        <div className="hidden w-[300px] text-white md:block">
          <h3 className="mb-3 font-[family-name:var(--font-hl-serif)] text-[34px] font-medium leading-tight">What a buyer sees</h3>
          <p className="text-sm leading-relaxed text-white/80">Scrolling Facebook on their phone, in a group or on your page. The graphic stops the scroll, the caption gives the numbers, and the ask is a text.</p>
          <ul className="my-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-white/80">
            <li>
              <b className="text-white">No street address.</b> They reach out to get it, and that&apos;s the lead.
            </li>
            <li>
              <b className="text-white">Fast replies.</b> Grok answers and asks for their number.
            </li>
            <li>
              <b className="text-white">Every reply lands in Deals → Inquiries,</b> ready to add to GHL as a buyer.
            </li>
          </ul>
          <button type="button" className={btnSecondary} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function Comment({ initials, color, name, text, meta, reply = false }: { initials: string; color: string; name: string; text: string; meta: string; reply?: boolean }) {
  return (
    <div className={`mt-2.5 flex gap-2 ${reply ? "ml-10" : ""}`}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold text-white" style={{ background: color }}>
        {initials}
      </span>
      <div>
        <div className="rounded-2xl bg-[#f0f2f5] px-3 py-2 text-sm text-[#050505]">
          <b className="block text-[13px]">{name}</b>
          {text}
        </div>
        <div className="ml-3 mt-1 text-xs font-semibold text-[#65676b]">{meta} · Like · Reply</div>
      </div>
    </div>
  );
}
