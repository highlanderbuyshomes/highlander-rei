"use client";

import { useEffect, useState, useTransition } from "react";
import { homeEvent } from "../../actions";
import { HeartIcon, XIcon } from "../HomeFeed";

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
    <div className="flex shrink-0 gap-2">
      <button type="button" onClick={() => act(passed ? "unpass" : "pass")} aria-pressed={passed} aria-label={passed ? "Bring this home back" : "Not for me"} title={passed ? "Bring back" : "Not for me"} className={`grid h-12 w-12 place-items-center border active:scale-90 ${passed ? "border-[#1a1a1a] bg-[#1a1a1a] text-white" : "border-[#1a1a1a]/15 bg-transparent text-[#1a1a1a]"}`}>
        <XIcon />
      </button>
      <button type="button" onClick={() => act(saved ? "unsave" : "save")} aria-pressed={saved} aria-label={saved ? "Remove from saved" : "Save this home"} title={saved ? "Saved" : "Save"} className={`grid h-12 w-12 place-items-center border ${saved ? "border-[#4bb9d4] bg-[#4bb9d4]/10" : "border-[#1a1a1a]/15 bg-transparent"} active:scale-90`}>
        <HeartIcon on={saved} />
      </button>
    </div>
  );
}
