"use client";

import { useState } from "react";
import { chip } from "../_ui/look";

const ROLES = [
  { value: "caller", label: "Caller", hint: "Dialer only" },
  { value: "admin", label: "Admin", hint: "Full access" },
];

/** Team member role as two tap chips; posts as a hidden field named `role`. */
export default function RolePicker({ defaultValue = "caller" }: { defaultValue?: string }) {
  const [v, setV] = useState(defaultValue);
  return (
    <div>
      <input type="hidden" name="role" value={v} />
      <div className="flex flex-wrap gap-1.5">
        {ROLES.map((r) => (
          <button key={r.value} type="button" onClick={() => setV(r.value)} aria-pressed={v === r.value} className={chip(v === r.value)}>
            {r.label}
            <span className="text-xs opacity-60">{r.hint}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
