"use client";

import { useState } from "react";
import { NUMBER_ROLES, ROLE_LABEL, type NumberRole } from "@/lib/hub/number-roles";
import { Menu } from "../dialer/_ui/bits";

const OPTIONS = [{ value: "", label: "Anyone" }, ...NUMBER_ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))];

/** Who a number is for, in the admin's dropdown look; posts as a hidden field named `name`. */
export default function RoleMenu({ name, value, label }: { name: string; value: NumberRole | "" ; label: string }) {
  const [v, setV] = useState<string>(value);
  return (
    <>
      <input type="hidden" name={name} value={v} />
      <Menu icon="users" title={label} label={OPTIONS.find((o) => o.value === v)?.label ?? "Anyone"} options={OPTIONS} value={[v]} onChange={([x]) => setV(x ?? "")} align="right" className="w-full" />
    </>
  );
}
