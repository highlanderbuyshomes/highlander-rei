"use client";

// Delete for one offer: the first click asks, the second deletes. No browser pop-up.
import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deleteOffer } from "../history/actions";

export function DeleteOfferButton({ id, address }: { id: string; address: string }) {
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();

  if (!asking) {
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        title={`Delete ${address}`}
        aria-label={`Delete ${address}`}
        className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-red-500/10 hover:text-red-700"
      >
        <Trash2 className="h-4 w-4" strokeWidth={1.8} />
      </button>
    );
  }
  return (
    <span className="inline-flex items-center gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const fd = new FormData();
            fd.set("id", id);
            await deleteOffer(fd);
          })
        }
        className="h-8 rounded-lg bg-red-600 px-2.5 text-xs font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-60"
      >
        {pending ? "Deleting…" : "Delete"}
      </button>
      <button type="button" disabled={pending} onClick={() => setAsking(false)} className="h-8 rounded-lg px-2 text-xs font-medium text-muted hover:text-ink">
        Cancel
      </button>
    </span>
  );
}
