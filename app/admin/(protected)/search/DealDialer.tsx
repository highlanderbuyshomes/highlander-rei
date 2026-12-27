"use client";

import { useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import type { DirectoryBuyer } from "@/lib/hub/buyer-directory";
import type { DialListing } from "@/lib/hub/dial-listing";
import { mlsLinks } from "@/lib/search/mls-links";
import { BoardProvider } from "../pipeline/_ui/board-context";
import { dialerBuyers } from "../pipeline/_ui/dialer-actions";
import { prepareAgentDial } from "./agent-lead";
import type { ReachListing } from "./AgentReach";
import { notify } from "./toast";

// Highlander's Single Line Dialer (the boards' one), loaded when a session starts.
const BuyerDialer = dynamic(() => import("../pipeline/_ui/buyer-dialer").then((m) => m.BuyerDialer), { ssr: false });

type Session = { buyers: DirectoryBuyer[]; contactBase: string | null; listings: Record<string, DialListing[]> };
let session: Session | null = null;
const subs = new Set<() => void>();
const set = (s: Session | null) => {
  session = s;
  subs.forEach((f) => f());
};

/** What the dialer shows about a listing: given by Deal Intelligence (with reasons), else built from the MLS #. */
function dialOf(l: ReachListing): DialListing {
  if (l.dial) return l.dial;
  const [street, city = ""] = l.address.split(",").map((x) => x.trim());
  const links = mlsLinks({ mlsNumber: l.mlsNumber, address: street, city, zip: "" });
  return { address: l.address, mlsNumber: l.mlsNumber, reasons: [], flexmls: links.flexmls, curbview: links.curbview };
}

/** A record for an agent who isn't on Agent Outreach yet (they get a card only if the call is logged New Lead or Contacted). */
function agentRecord(d: { contactId: string; name: string; phone: string; office: string | null }): DirectoryBuyer {
  return {
    id: `g:${d.contactId}`, contactId: d.contactId, name: d.name, company: d.office, contact: d.name, vip: false, phone: d.phone, email: null,
    states: [], counties: [], cities: [], tags: ["listing agent"], funding: null, closeTime: null, titleCompany: null, minBeds: null, minBaths: null,
    minSqft: null, maxSqft: null, minYear: null, notes: "", deals: [], dealsLastYear: null, proofOfFunds: null, strategies: [], propertyTypes: [],
    priceRanges: [], createdAt: Date.now(),
  };
}

/**
 * Opens the Single Line Dialer on listing agents. `agent`: a specific agent of that listing; else its first agent with a phone.
 * Resolves false when there was nobody to call.
 */
export async function startDealDial(items: { listing: ReachListing; agent?: { name: string; phone: string; email: string | null; office: string | null } }[]): Promise<boolean> {
  const plain = items.map(({ listing: { id, address, mlsNumber }, agent }) => ({ listing: { id, address, mlsNumber }, agent }));
  const q = await prepareAgentDial(plain);
  if ("error" in q) {
    notify(q.error, true);
    return false;
  }
  if (!q.dials.length) {
    notify("No agent phone to call on those listings.", true);
    return false;
  }
  if (q.skipped) notify(`${q.skipped} listing${q.skipped === 1 ? "" : "s"} had no agent phone`);
  const ids = [...new Set(q.dials.map((d) => d.contactId))];
  const onBoard = new Map((await dialerBuyers(ids, "agents").catch(() => [] as DirectoryBuyer[])).map((b) => [b.contactId, b]));
  const buyers = ids.map((id) => onBoard.get(id) ?? agentRecord(q.dials.find((d) => d.contactId === id)!));
  const byId = new Map(items.map((x) => [x.listing.id, dialOf(x.listing)]));
  const listings: Record<string, DialListing[]> = {};
  for (const d of q.dials) {
    const l = byId.get(d.listingId);
    if (l && !listings[d.contactId]?.some((x) => x.mlsNumber === l.mlsNumber)) (listings[d.contactId] ??= []).push(l);
  }
  set({ buyers, contactBase: q.contactBase, listings });
  return true;
}

/** Mounted once on Deal Search: the dialer session, when one is open. */
export function DealDialerHost() {
  const s = useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => void subs.delete(f);
    },
    () => session,
    () => null,
  );
  if (!s) return null;
  return (
    <BoardProvider board="agents" contactBase={s.contactBase}>
      <BuyerDialer buyers={s.buyers} listings={s.listings} onClose={() => set(null)} />
    </BoardProvider>
  );
}
