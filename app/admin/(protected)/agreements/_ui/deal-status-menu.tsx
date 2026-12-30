"use client";

// Deal status for one offer, changed in place from Offer History. Same popover as the filters.
import { useState, useTransition } from "react";
import { DEAL_LABELS, DEAL_STATUSES, type DealStatus } from "@/lib/offers/offer-status";
import { setDealStatus } from "../history/actions";
import { Dropdown } from "./dropdown";

const DOT: Record<DealStatus, string> = {
  offer_made: "bg-navy",
  under_contract: "bg-amber-500",
  assigned: "bg-violet-500",
  closed: "bg-emerald-500",
};

export function DealStatusMenu({ id, value }: { id: string; value: DealStatus }) {
  const [current, setCurrent] = useState(value);
  const [pending, start] = useTransition();
  return (
    <Dropdown
      variant="filter"
      label="Deal status"
      value={current}
      disabled={pending}
      className="w-full"
      icon={<span className={`h-2 w-2 shrink-0 rounded-full ${DOT[current]}`} />}
      options={DEAL_STATUSES.map((s) => ({ value: s, label: DEAL_LABELS[s] }))}
      onChange={(v) => {
        setCurrent(v as DealStatus);
        start(() => setDealStatus(id, v));
      }}
    />
  );
}
