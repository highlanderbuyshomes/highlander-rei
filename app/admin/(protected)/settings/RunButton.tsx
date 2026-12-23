"use client";

import { useFormStatus } from "react-dom";
import { btnPrimary } from "../_ui/look";

/** The run takes ~40 s; show it's working. */
export default function RunButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={`${btnPrimary} ${pending ? "cursor-wait" : ""}`}>
      {pending ? "Running…" : "Run now"}
    </button>
  );
}
