"use client";

import { useState } from "react";
import { Menu } from "../dialer/_ui/bits";

/** A form dropdown in the admin's menu look; posts the picked value as a hidden field named `name`. */
export default function FieldMenu({ name, label, options, defaultValue }: { name: string; label: string; options: { value: string; label: string }[]; defaultValue?: string }) {
  const [v, setV] = useState(defaultValue ?? options[0]?.value ?? "");
  return (
    <>
      <input type="hidden" name={name} value={v} />
      <Menu title={label} label={options.find((o) => o.value === v)?.label ?? ""} options={options} value={[v]} onChange={([x]) => setV(x ?? v)} className="w-full" />
    </>
  );
}
