// The Dialer: a Sellers board slice, an uploaded CSV mid-preview, GHL smart lists, and a session mid-call.
import type { BoardKey } from "@/lib/hub/boards";
import { DEFAULT_OUTCOMES, sourceKey, type DialContact, type ListInfo, type SmartList } from "@/lib/hub/dialer";
import type { GhlNote } from "@/lib/hub/ghl";
import { STAGES } from "./pipeline";
import { addressOf, people } from "./people";

const HOUR = 3600_000, DAY = 24 * HOUR;

export const dialerOutcomes = DEFAULT_OUTCOMES;

/** Board cards as the dialer reads them: a stage each, some called before, one DNC, one with no phone. */
export function dialerContacts(board: BoardKey, now: number, count = 24): DialContact[] {
  const stages = STAGES[board];
  return people(board, count).map((p, i) => ({
    key: `ghl:ghl-${board}-${i + 1}`,
    contactId: `ghl-${board}-${i + 1}`,
    name: p.name,
    phone: i === 6 ? null : p.phone,
    email: p.email,
    address: addressOf(p),
    board,
    stage: stages[i % 3].name,
    stageId: stages[i % 3].id,
    tags: i === 9 ? [...p.tags, "dialer-dnc"] : i % 4 === 1 ? [...p.tags, "dialer-follow-up"] : p.tags,
    lastCalledAt: i % 4 === 1 ? now - (3 + i) * DAY : i === 3 ? now - 3 * HOUR : null,
    lastOutcome: i % 4 === 1 ? "follow-up" : i === 3 ? "no-answer" : null,
  }));
}

export function pipelineSeed(now: number) {
  return { board: "sellers" as const, stages: STAGES.sellers, contacts: dialerContacts("sellers", now), picked: [STAGES.sellers[0].id, STAGES.sellers[1].id] };
}

export const dialerLists = (now: number): ListInfo[] => [
  { id: "7d0c2f7a-5a7e-4d9b-9a51-0f6c1c1b2a01", name: "Maricopa absentee owners", createdAt: now - 2 * DAY, count: 412 },
  { id: "7d0c2f7a-5a7e-4d9b-9a51-0f6c1c1b2a02", name: "Expired listings Dec", createdAt: now - 9 * DAY, count: 87 },
];

/** A PropStream-style export: odd headers, one bad phone, one duplicate. */
export function uploadSeed() {
  const rows = people("sellers", 9).map((p, i) => {
    const [first, ...last] = p.name.split(" ");
    const phone = i === 4 ? "555-0101" : i === 7 ? people("sellers", 9)[2].phone.replace("+1", "") : p.phone.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3");
    return [first, last.join(" "), phone, p.email, p.street, p.city, "AZ", p.zip, i % 2 ? "Absentee" : "Vacant"];
  });
  const header = ["Owner 1 First Name", "Owner 1 Last Name", "Wireless 1", "Email", "Property Address", "Property City", "Property State", "Property Zip", "Notes"];
  const text = [header, ...rows].map((r) => r.map((c) => (/[,"]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")).join("\n");
  return { fileName: "absentee-owners-85203.csv", text };
}

export const smartLists: SmartList[] = [
  { id: "sl-hot-sellers-0001", name: "Hot sellers", rule: { any: ["motivated", "dialer-hot"], all: [], none: ["dialer-dnc"] } },
  { id: "sl-follow-up-0002", name: "Follow-ups this week", rule: { any: ["dialer-follow-up"], all: [], none: ["dialer-dnc", "dialer-appointment"] } },
  { id: "sl-probate-00003", name: "Probate · Phoenix", rule: { any: [], all: ["probate", "phoenix"], none: [] } },
];

export const ghlTags = [
  "absentee", "buyer", "cash", "chandler", "dialer-appointment", "dialer-dnc", "dialer-follow-up", "dialer-hot", "dialer-no-answer",
  "dialer-upload", "gilbert", "mesa", "motivated", "phoenix", "pre-foreclosure", "probate", "scottsdale", "tired landlord", "vacant",
];

export function ghlSeed(now: number) {
  const contacts = dialerContacts("sellers", now, 18).map((c, i) => ({ ...c, board: null, stage: null, stageId: null, tags: [...new Set(i % 3 ? ["motivated", ...c.tags] : ["dialer-hot", ...c.tags])] }));
  return { tags: ghlTags, presetId: smartLists[0].id, contacts, total: contacts.length };
}

/** Twelve calls into an 80-ish person Sellers session. */
export function sessionSeed(now: number) {
  const queue = dialerContacts("sellers", now, 40).filter((c) => c.phone && !c.tags.includes("dialer-dnc"));
  const done = queue.slice(0, 11).map((c) => c.key);
  const cur = queue[11];
  const notes: Record<string, GhlNote[]> = {
    [cur.contactId!]: [
      { id: "n1", body: "Call: Follow up (Steven, Highlander Dialer)\nWants to wait until the tenant moves out in January. Call back first week of Jan.", at: now - 6 * DAY },
      { id: "n2", body: "Inherited the house from her mother; brother is on title too.", at: now - 20 * DAY },
    ],
  };
  return {
    sourceKey: sourceKey.pipeline("sellers", [STAGES.sellers[0].id, STAGES.sellers[1].id]),
    label: "Sellers · New Lead, Contacted",
    queue,
    index: 11,
    done,
    notes,
  };
}
