"use client";

// A filter dropdown whose choices are links: picking one loads the page with that filter in the URL.
import { useRouter } from "next/navigation";
import { CalendarDays, CircleDot, House, ListFilter } from "lucide-react";
import { Dropdown } from "./dropdown";

const ICONS = {
  type: ListFilter,
  date: CalendarDays,
  status: CircleDot,
  listing: House,
} as const;

export function FilterMenu({
  label,
  icon,
  value,
  options,
}: {
  label: string;
  icon: keyof typeof ICONS;
  value: string;
  options: { value: string; label: string; href: string }[];
}) {
  const router = useRouter();
  const Icon = ICONS[icon];
  return (
    <Dropdown
      variant="filter"
      label={label}
      value={value}
      options={options}
      icon={<Icon className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.8} />}
      onChange={(v) => {
        const o = options.find((x) => x.value === v);
        if (o) router.push(o.href);
      }}
    />
  );
}
