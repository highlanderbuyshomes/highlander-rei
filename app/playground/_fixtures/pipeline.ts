// Pipeline boards (List View, Pipeline, Inbox) with sample cards, buy boxes and text threads.
import type { BoardKey } from "@/lib/hub/boards";
import type { DirectoryBuyer } from "@/lib/hub/buyer-directory";
import type { BuyerRow, ChatMessage } from "@/lib/hub/dispo-inbox";
import type { Opp, Pipeline, Stage } from "@/lib/hub/ghl-pipeline";
import type { Sentiment } from "@/lib/hub/sentiment";
import { addressOf, people, type Person } from "./people";

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;

export const STAGES: Record<BoardKey, Stage[]> = {
  sellers: ["New Lead", "Contacted", "Appointment Set", "Offer Sent", "Under Contract", "Closed"].map((name, i) => ({ id: `s-st-${i}`, name })),
  buyers: ["New Buyer", "Qualified", "VIP Buyers", "Sent Deal", "Under Contract", "Closed"].map((name, i) => ({ id: `b-st-${i}`, name })),
  agents: ["New Agent", "Reached Out", "Interested", "Sent Deal", "Partner"].map((name, i) => ({ id: `a-st-${i}`, name })),
  investors: ["New Investor", "Intro Call", "Reviewing Deal", "Committed", "Funded"].map((name, i) => ({ id: `i-st-${i}`, name })),
};

const CONVO: Record<BoardKey, [boolean, string][][]> = {
  sellers: [
    [[true, "Hi Maria, this is Steven with Highlander REI. Are you still thinking about selling the house on Camelback?"], [false, "Yes, we might. What would you offer?"], [true, "Happy to run numbers. Any repairs needed? Roof, AC, plumbing?"], [false, "AC is about 15 years old and the kitchen is original."]],
    [[true, "Hey, following up on the letter we sent about your property in Mesa."], [false, "Who is this?"]],
    [[false, "Got your postcard. How fast can you close?"], [true, "We can close in as little as 10 days with cash. Want to set up a walkthrough?"], [false, "Thursday afternoon works"]],
    [[true, "Just checking in. Still open to an offer?"], [false, "Not right now, maybe in the spring."]],
  ],
  buyers: [
    [[true, "New deal in Glendale: 3/2, 1,450 sqft, ARV $365k, asking $255k. Want the address?"], [false, "Yes send the address and pics"]],
    [[true, "Off-market flip in Chandler, needs full rehab. $289k."], [false, "What are the comps?"], [true, "Three sold within half a mile between $410k and $432k in the last 4 months."]],
    [[true, "Got a duplex in Tempe near ASU, cash only."], [false, "Not interested in Tempe, thanks."]],
    [[false, "Do you have anything in the West Valley under $300k?"], [true, "Working on one in Avondale right now, will send by Friday."]],
  ],
  agents: [
    [[true, "Hi! We buy as-is for cash. Do you have any listings that aren't moving?"], [false, "I have an expired one in Peoria. Seller is motivated."]],
    [[true, "Would you be open to sending us pocket listings? We close fast."], [false, "Sure, what areas?"]],
  ],
  investors: [
    [[true, "We have a Scottsdale flip needing $180k in purchase + rehab funding, 12% for 6 months."], [false, "Send me the deal sheet."]],
    [[false, "Any new JV deals this month?"], [true, "Two coming up in Mesa. I'll send packets Monday."]],
  ],
};

const messages = (board: BoardKey, i: number, now: number): ChatMessage[] => {
  const convo = CONVO[board][i % CONVO[board].length];
  const start = now - (i + 1) * 5 * HOUR - convo.length * 20 * MIN;
  // Sample texts carry the (555) number they went through, like real ones sent from Highlander.
  const via = i % 2 ? "+16025550141" : "+16025550140";
  return convo.map(([out, body], j) => ({ id: `${board}-${i}-m${j}`, body, at: start + j * 20 * MIN, out, status: out ? "delivered" : null, media: [], via }));
};

const SENTIMENTS: Sentiment[] = ["positive", "unsure", "negative", "positive", "optout"];

/** List View: everyone on the board with their buy box. */
export function directory(board: BoardKey, now: number): DirectoryBuyer[] {
  return people(board).map((p, i) => ({
    id: `rec-${p.id}`,
    contactId: `ghl-${p.id}`,
    name: p.name,
    company: p.company,
    contact: p.company ? p.name : null,
    vip: board === "buyers" && i % 4 === 1,
    phone: p.phone,
    email: p.email,
    states: ["AZ"],
    counties: [i % 3 === 2 ? "Pima" : "Maricopa"],
    cities: p.tags.filter((t) => /^[a-z]+$/.test(t) && !["cash", "vip", "motivated", "probate", "vacant", "passive"].includes(t)),
    tags: p.tags,
    funding: ["Cash", "Hard money", "Private money", "Conventional"][i % 4],
    closeTime: ["7 days", "14 days", "30 days"][i % 3],
    titleCompany: i % 2 ? "Fidelity Title, Scottsdale" : null,
    minBeds: [3, 2, 3, 4, null][i % 5],
    minBaths: [2, 1, 2, null][i % 4],
    minSqft: [1200, 1000, 1500, null][i % 4],
    maxSqft: [2500, null, 3000][i % 3],
    minYear: [1975, null, 1990][i % 3],
    notes: i % 3 === 0 ? "Prefers single-family, no HOA. Closes with own title company." : "",
    deals: i % 3 === 0 ? [{ id: `d-${p.id}`, address: addressOf(p), closedOn: "2026-09-14" }] : [],
    dealsLastYear: ["0", "1-3", "4-10", "10+"][i % 4],
    proofOfFunds: i % 2 ? "On file" : null,
    strategies: [["Fix & flip"], ["Buy & hold", "BRRRR"], ["Wholesale"]][i % 3],
    propertyTypes: [["Single family"], ["Single family", "Multi-family"], ["Condo"]][i % 3],
    priceRanges: [["$200k-$350k"], ["$350k-$500k"], ["$500k+"]][i % 3],
    createdAt: now - (i + 2) * 3 * DAY,
  }));
}

const opp = (board: BoardKey, p: Person, i: number, now: number): Opp => {
  const stages = STAGES[board];
  const m = messages(board, i, now);
  const last = m[m.length - 1];
  const theyWrote = !!last && !last.out;
  return {
    id: `opp-${p.id}`,
    name: board === "sellers" ? addressOf(p) : p.name,
    stageId: stages[i % stages.length].id,
    status: i === 13 ? "won" : i === 12 ? "lost" : "open",
    value: board === "sellers" ? 240_000 + ((i * 37_000) % 260_000) : board === "investors" ? 150_000 + i * 25_000 : null,
    contactId: `ghl-${p.id}`,
    contactName: p.name,
    assignedTo: i % 2 ? "u-steven" : "u-jordan",
    company: p.company,
    phone: p.phone,
    email: p.email,
    tags: p.tags,
    source: p.source,
    createdAt: now - (i + 1) * 2 * DAY,
    stageAt: now - (i + 1) * 20 * HOUR,
    activityAt: last?.at ?? now - i * DAY,
    lastText: last ? { body: last.body, at: last.at, out: last.out } : null,
    needsReply: theyWrote && i % 2 === 0,
    waiting: { text: theyWrote, call: i % 5 === 3 },
    lastOut: i % 6 === 5 ? null : now - (i + 1) * 3 * HOUR,
    box: null,
    url: "#",
  };
};

/** Pipeline view: the board's stages with every card. */
export function pipeline(board: BoardKey, now: number): Pipeline {
  const opps = people(board).map((p, i) => opp(board, p, i, now));
  const dir = directory(board, now);
  for (const o of opps) {
    const d = dir.find((b) => b.contactId === o.contactId);
    if (d && board === "buyers") o.box = { states: d.states, counties: d.counties, cities: d.cities, vip: d.vip, funding: d.funding, closeTime: d.closeTime, minBeds: d.minBeds, minBaths: d.minBaths, minSqft: d.minSqft, maxSqft: d.maxSqft, minYear: d.minYear };
  }
  return { id: `pl-${board}`, name: board, stages: STAGES[board], opps, cities: ["phoenix", "mesa", "scottsdale", "tempe", "chandler", "gilbert", "glendale", "peoria", "tucson"] };
}

/** Inbox: one text thread per person who has one. */
export function inbox(board: BoardKey, now: number): BuyerRow[] {
  return people(board, 10).map((p, i) => {
    const m = messages(board, i, now);
    const theirs = m.filter((x) => !x.out);
    const sentiment = SENTIMENTS[i % SENTIMENTS.length];
    return {
      id: `ghl:ghl-${p.id}`,
      source: "ghl",
      url: "#",
      name: p.name,
      phone: p.phone,
      email: p.email,
      tags: p.tags,
      areas: [p.city.toLowerCase()],
      owners: [i % 2 ? "Steven" : "Jordan"],
      dealsCount: i % 3,
      dnd: sentiment === "optout",
      messages: m,
      at: theirs[theirs.length - 1]?.at ?? m[0].at,
      lastAt: m[m.length - 1].at,
      unread: i % 3 === 0 ? theirs.length : 0,
      readAt: i % 3 === 0 ? 0 : now,
      starred: i % 4 === 1,
      auto: sentiment,
      label: null,
      handled: i % 5 === 4,
    };
  });
}

/** Stage per contact for the Inbox ("c:<contactId>" keys, as the board page builds them). */
export function stageByContact(board: BoardKey, now: number): Record<string, string> {
  return Object.fromEntries(pipeline(board, now).opps.filter((o) => o.status === "open").map((o) => [`c:${o.contactId}`, o.stageId]));
}
