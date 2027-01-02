"use client";

import { useRef, useState } from "react";
import { btnSecondary } from "../_ui/look";
import { Icon } from "./SettingsIcon";

/** One button: pick a PDF and its form submits right away (the browser's file box never shows). */
export default function UploadPdf({ label, replace }: { label: string; replace: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <input
        ref={input}
        type="file"
        name="file"
        accept="application/pdf"
        tabIndex={-1}
        aria-hidden
        className="sr-only"
        onChange={(e) => {
          if (!e.target.files?.length) return;
          setBusy(true);
          e.target.form?.requestSubmit();
        }}
      />
      <button type="button" onClick={() => input.current?.click()} disabled={busy} aria-label={`${replace ? "Replace" : "Upload"} ${label} PDF`} className={btnSecondary}>
        <Icon name="upload" className={`h-4 w-4 text-muted ${busy ? "animate-pulse" : ""}`} />
        {busy ? "Uploading…" : replace ? "Replace" : "Upload"}
      </button>
    </>
  );
}
