"use client";

// Copied from the THC admin (src/app/admin/assignees.tsx); people are Highlander accounts.
import { useEffect, useRef, useState } from "react";
import type { AppUser as User } from "@/lib/hub/users";
import { initials } from "@/lib/hub/format";

const firstName = (users: User[], id: string) => users.find((u) => u.id === id)?.name.split(" ")[0] ?? "Unknown";

/** Overlapping initials for everyone on a task. */
export function AvatarStack({ users, ids, size = "h-6 w-6 text-[10px]" }: { users: User[]; ids: string[]; size?: string }) {
  return (
    <span className="flex shrink-0 -space-x-1.5">
      {ids.slice(0, 3).map((id) => {
        const u = users.find((x) => x.id === id);
        return (
          <span key={id} title={u?.name} className={`flex items-center justify-center rounded-full bg-navy font-semibold text-white ring-2 ring-white ${size}`}>
            {u ? initials(u.name) : "?"}
          </span>
        );
      })}
      {ids.length > 3 && (
        <span className={`flex items-center justify-center rounded-full bg-canvas font-semibold text-navy ring-2 ring-white ${size}`}>+{ids.length - 3}</span>
      )}
    </span>
  );
}

/** Tap names to add or remove them. Posts one `assigneeId` field per person. */
export function AssigneeChips({ users, value, onChange }: { users: User[]; value: string[]; onChange: (ids: string[]) => void }) {
  const toggle = (id: string) => {
    const next = value.includes(id) ? value.filter((x) => x !== id) : [...value, id];
    if (next.length) onChange(next);
  };
  return (
    <div>
      <div className="mb-1 text-xs font-medium text-muted">Assign to</div>
      {value.map((id) => (
        <input key={id} type="hidden" name="assigneeId" value={id} />
      ))}
      <div className="flex flex-wrap gap-1.5">
        {users.map((u) => {
          const on = value.includes(u.id);
          return (
            <button
              key={u.id}
              type="button"
              onClick={() => toggle(u.id)}
              aria-pressed={on}
              className={`flex items-center gap-1.5 rounded-full border py-1 pl-1 pr-3 text-sm transition-colors ${
                on ? "border-navy bg-navy text-white" : "border-line text-ink hover:border-navy/40"
              }`}
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-semibold ${on ? "bg-gold text-navy-deep" : "bg-canvas text-navy"}`}
              >
                {on ? "✓" : initials(u.name)}
              </span>
              {u.name.split(" ")[0]}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Row control: shows who's on the task; tap to check people on or off. */
export function AssigneeMenu({
  users,
  value,
  onChange,
  compact = false,
}: {
  users: User[];
  value: string[];
  onChange: (ids: string[]) => void;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const toggle = (id: string) => {
    const next = value.includes(id) ? value.filter((x) => x !== id) : [...value, id];
    if (next.length) onChange(next);
  };
  const label = value.length === 1 ? firstName(users, value[0]) : value.length === 2 ? value.map((id) => firstName(users, id)).join(" & ") : `${value.length} people`;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Assigned to"
        className={`flex items-center gap-1.5 rounded-full text-left hover:bg-canvas ${compact ? "bg-canvas px-1.5 py-0.5 text-xs" : "py-0.5 pl-0.5 pr-2 text-sm"}`}
      >
        {!compact && <AvatarStack users={users} ids={value} />}
        <span className="max-w-32 truncate">{label}</span>
        <svg viewBox="0 0 24 24" className="h-3 w-3 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div className={`absolute z-20 mt-1 w-52 rounded-xl border border-line bg-white py-1 text-sm shadow-lg ${compact ? "right-0" : "left-0"}`}>
          {users.map((u) => {
            const on = value.includes(u.id);
            return (
              <label key={u.id} className="flex cursor-pointer items-center gap-2.5 px-3 py-2 hover:bg-canvas">
                <input type="checkbox" checked={on} onChange={() => toggle(u.id)} disabled={on && value.length === 1} />
                <span className="truncate">{u.name}</span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
