"use client";

import { Trash2 } from "lucide-react";

export default function DeleteAgreementForm({ action }: { action: () => Promise<void> }) {
  return (
    <form action={action}>
      <button
        type="submit"
        onClick={(event) => {
          if (!window.confirm("Permanently delete this agreement? This cannot be undone.")) {
            event.preventDefault();
          }
        }}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-sm font-medium text-red-600 transition hover:bg-red-50 active:scale-95"
      >
        <Trash2 className="h-4 w-4" strokeWidth={1.75} />
        Delete permanently
      </button>
    </form>
  );
}
