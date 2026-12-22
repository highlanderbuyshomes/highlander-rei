"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export default function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const Ico = copied ? Check : Copy;
  return (
    <button
      type="button"
      onClick={copy}
      className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition active:scale-95 ${
        copied ? "bg-emerald-50 text-emerald-700" : "bg-navy text-white hover:bg-navy-deep"
      }`}
    >
      <Ico className="h-4 w-4" strokeWidth={1.75} />
      {copied ? "Copied" : "Copy link"}
    </button>
  );
}
