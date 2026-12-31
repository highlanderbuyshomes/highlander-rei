"use client";

import { useEffect, useState, useTransition } from "react";
import { homeEvent } from "../../actions";
import OptInSheet from "../../OptInSheet";
import ShareButton from "../../ShareButton";
import { HeartIcon, XIcon } from "../HomeFeed";

type Kind = "save" | "unsave" | "pass" | "unpass";

/** Save / pass on one home, and the view that tells Steven they looked. The first save or pass asks who they are. */
export default function HomeActions({ token, preview, mls, saved: wasSaved, passed: wasPassed, optedIn: wasIn, agentFirst, address }: { token: string; preview: boolean; mls: string; saved: boolean; passed: boolean; optedIn: boolean; agentFirst: string; address: string }) {
  const [saved, setSaved] = useState(wasSaved);
  const [passed, setPassed] = useState(wasPassed);
  const [optedIn, setOptedIn] = useState(wasIn);
  const [asking, setAsking] = useState<Kind | null>(null);
  const [, start] = useTransition();

  useEffect(() => {
    if (!preview) void homeEvent(token, mls, "view");
  }, [token, mls, preview]);

  const act = (kind: Kind) => {
    if (!preview && !optedIn) return setAsking(kind);
    setSaved(kind === "save");
    setPassed(kind === "pass");
    if (preview) return;
    start(async () => {
      const r = await homeEvent(token, mls, kind);
      if (r && "optIn" in r) {
        setOptedIn(false);
        return setAsking(kind);
      }
      if (r) { setSaved(r.saved.includes(mls)); setPassed(r.passed.includes(mls)); }
    });
  };

  return (
    <div className="flex shrink-0 flex-col items-end gap-1.5">
    <div className="flex gap-2">
      <button type="button" onClick={() => act(passed ? "unpass" : "pass")} aria-pressed={passed} aria-label={passed ? "Bring this home back" : "Not for me"} title={passed ? "Bring back" : "Not for me"} className={`grid h-12 w-12 place-items-center border active:scale-90 ${passed ? "border-[#1a1a1a] bg-[#1a1a1a] text-white" : "border-[#1a1a1a]/15 bg-transparent text-[#1a1a1a]"}`}>
        <XIcon />
      </button>
      <button type="button" onClick={() => act(saved ? "unsave" : "save")} aria-pressed={saved} aria-label={saved ? "Remove from saved" : "Save this home"} title={saved ? "Saved" : "Save"} className={`grid h-12 w-12 place-items-center border ${saved ? "border-[#4bb9d4] bg-[#4bb9d4]/10" : "border-[#1a1a1a]/15 bg-transparent"} active:scale-90`}>
        <HeartIcon on={saved} />
      </button>
    </div>
      {/* Share, right under the heart and "Not for me" (same as on the cards). */}
      <ShareButton token={token} mls={mls} address={address} preview={preview} className="relative -mr-2" />
      {asking && (
        <OptInSheet
          token={token}
          agentFirst={agentFirst}
          onClose={() => setAsking(null)}
          onDone={(r) => {
            const kind = asking;
            setOptedIn(true);
            setAsking(null);
            const has = r.saved.includes(mls) ? "save" : r.passed.includes(mls) ? "pass" : null;
            setSaved(has === "save");
            setPassed(has === "pass");
            if (has !== kind) {
              start(async () => {
                const x = await homeEvent(token, mls, kind);
                if (x && !("optIn" in x)) { setSaved(x.saved.includes(mls)); setPassed(x.passed.includes(mls)); }
              });
              setSaved(kind === "save");
              setPassed(kind === "pass");
            }
          }}
        />
      )}
    </div>
  );
}
