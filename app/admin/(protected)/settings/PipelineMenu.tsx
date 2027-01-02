"use client";

import { useState } from "react";
import { Menu } from "../dialer/_ui/bits";

/** Which GHL pipeline a board reads, in the admin's dropdown look; posts as a hidden field named `name`. */
export default function PipelineMenu({ name, value, fallback, pipelines, label }: { name: string; value: string; fallback: string; pipelines: string[]; label: string }) {
  const [v, setV] = useState(value);
  const options = [
    { value: "", label: `${fallback} (default)` },
    ...(value && !pipelines.includes(value) ? [{ value, label: `${value} (not in GHL)` }] : []),
    ...pipelines.filter((n) => n !== fallback).map((n) => ({ value: n, label: n })),
  ];
  return (
    <>
      <input type="hidden" name={name} value={v} />
      <Menu icon="board" title={label} label={options.find((o) => o.value === v)?.label ?? fallback} options={options} value={[v]} onChange={([x]) => setV(x ?? "")} className="w-full" />
    </>
  );
}
