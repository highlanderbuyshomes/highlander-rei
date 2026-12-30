"use client";

import { useEffect, useState, useTransition } from "react";
import { homeEvent } from "../../actions";
import { HeartIcon } from "../HomeFeed";

/** Save / pass on one home, and the view that tells Steven they looked. */
export default function HomeActions({ token, preview, mls, saved: wasSaved, passed: wasPassed }: { token: string; preview: boolean; mls: string; saved: boolean; passed: boolean }) {
  const [saved, setSaved] = useState(wasSaved);
  const [passed, setPassed] = useState(wasPassed);
  const [, start] = useTransition();

  useEffect(() => {
    if (!preview) void homeEvent(token, mls, "view");
  }, [token, mls, preview]);

  const act = (kind: "save" | "unsave" | "pass" | "unpass") => {
    setSaved(kind === "save");
    setPassed(kind === "pass");
    if (preview) return;
    start(async () => {
      const r = await homeEvent(token, mls, kind);
      if (r) { setSaved(r.saved.includes(mls)); setPassed(r.passed.includes(mls)); }
    });
  };

  return (
    <div className="flex shrink-0 flex-col items-center gap-1.5">
      <button type="button" onClick={() => act(saved ? "unsave" : "save")} aria-pressed={saved} aria-label={saved ? "Remove from saved" : "Save this home"} className={`grid h-12 w-12 place-items-center rounded-full border ${saved ? "border-[#f3c4ad] bg-[#fff4ee]" : "border-[#e6e0d6] bg-white"} active:scale-90`}>
        <HeartIcon on={saved} />
      </button>
      <button type="button" onClick={() => act(passed ? "unpass" : "pass")} className="text-[12px] font-medium text-[#8a8f96]">
        {passed ? "Undo pass" : "Not for me"}
      </button>
    </div>
  );
}
