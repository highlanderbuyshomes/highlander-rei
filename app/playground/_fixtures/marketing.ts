// Marketing: cold-email recipients and history, and website signups.
import type { ColdContact, ColdEmailLog } from "@/lib/hub/cold-email";
import type { Signup } from "@/lib/hub/signups";
import type { ActivityRow, HomeAlertRow } from "@/app/admin/(protected)/marketing/home-alerts-view";
import type { BuyBox } from "@/app/admin/(protected)/pipeline/_ui/dialer-shared";
import { NO_EXTRAS } from "@/lib/homes/store";
import { people } from "./people";

const HOUR = 3600_000;

export function coldContacts(): Record<"sellers" | "buyers", ColdContact[]> {
  const of = (board: "sellers" | "buyers") =>
    people(board, 14).map((p, i) => ({ id: `ghl-${p.id}`, name: p.name, firstName: p.name.split(" ")[0], email: i % 5 === 4 ? null : p.email }));
  return { sellers: of("sellers"), buyers: of("buyers") };
}

export function coldEmailLog(now: number): ColdEmailLog[] {
  const subjects = ["Quick question about your property", "Cash offer for your home", "New off-market deal in Glendale", "Still interested in Mesa flips?"];
  return people("sellers", 6)
    .concat(people("buyers", 6))
    .map((p, i) => ({
      id: `ce-${i + 1}`,
      board: p.id.startsWith("sellers") ? "sellers" : "buyers",
      contactId: `ghl-${p.id}`,
      subject: subjects[i % subjects.length],
      status: i % 7 === 3 ? "failed" : "sent",
      error: i % 7 === 3 ? "Contact has no email address" : null,
      sentBy: "Steven",
      sentAt: new Date(now - (i + 1) * 5 * HOUR).toISOString(),
    }));
}

export function signups(now: number): Signup[] {
  return people("buyers", 9).map((p, i) => ({
    id: `su-${i + 1}`,
    name: p.name,
    email: i % 4 === 3 ? null : p.email,
    phone: i % 3 === 2 ? null : p.phone,
    source: ["deal-page", "buyers-list", "website"][i % 3],
    ghlContactId: i % 2 ? `ghl-${p.id}` : null,
    createdAt: new Date(now - (i + 1) * 11 * HOUR).toISOString(),
  }));
}

const box = (b: Partial<BuyBox>): BuyBox => ({
  areas: [], priceMin: null, priceMax: null, propertyTypes: [], strategies: [], funding: "", closeTime: "", proofOfFunds: "", titleCompany: "",
  minBeds: null, minBaths: null, minSqft: null, maxSqft: null, minYear: null, ...b,
});
const page = (now: number, over: Partial<NonNullable<HomeAlertRow["portal"]>>): NonNullable<HomeAlertRow["portal"]> => ({
  alerts: "twice_weekly", channels: ["email", "text"], lastSeenAt: null, lastAlertAt: new Date(now - 2 * 24 * HOUR).toISOString(),
  views: 0, visits: 0, saved: 0, passed: 0, link: "https://stevenculebro.com/homes/demo", hearts: [], viewed: [], shares: [], optedInAt: null, heartsSeenAt: null, timeline: [], homes: {}, members: [], ...over,
});

/** Retail buyers on Home alerts: one on their page now, one quiet, one whose buy box has no area yet. */
export function homeAlerts(now: number): { rows: HomeAlertRow[]; activity: ActivityRow[] } {
  const link = "https://stevenculebro.com/homes/demo?preview=1";
  const rows: HomeAlertRow[] = [
    {
      id: "h1", name: "Maria Lopez", email: "maria.lopez@example.com", phone: "(602) 555-0142", stage: "Buyer Search", ready: true, contactId: null, custom: { email: false, phone: false }, extras: { ...NO_EXTRAS, pool: true, rvGate: true, stories: "single", lotMin: 7000 },
      search: "3+ bd · 2+ ba · 1,500+ sq ft · under $500K in Avondale",
      box: box({ areas: ["Avondale", "Goodyear"], priceMax: 500_000, minBeds: 3, minBaths: 2, minSqft: 1500, propertyTypes: ["Single family"] }),
      portal: page(now, {
        lastSeenAt: new Date(now - 60_000).toISOString(), views: 14, saved: 2,
        hearts: [
          { mls: "6712201", address: "11823 W Pierce St, Avondale", price: 449_000, status: "Active", link, at: new Date(now - 3 * 60_000).toISOString() },
          { mls: "6712877", address: "2410 N 117th Dr, Avondale", price: 485_000, status: "Active", link, at: new Date(now - 26 * HOUR).toISOString() },
        ],
        viewed: [
          { mls: "6712201", address: "11823 W Pierce St, Avondale", price: 449_000, status: "Active", link, at: new Date(now - 2 * 60_000).toISOString(), count: 3 },
          { mls: "6713040", address: "1052 N 123rd Ln, Avondale", price: 412_500, status: "Coming Soon", link, at: new Date(now - 9 * 60_000).toISOString(), count: 1 },
          { mls: "6712877", address: "2410 N 117th Dr, Avondale", price: 485_000, status: "Active", link, at: new Date(now - 26 * HOUR).toISOString(), count: 2 },
        ],
      }),
    },
    {
      id: "h2", name: "James Carter", email: "jcarter@example.com", phone: "", stage: "Buyer Search", ready: true, contactId: null, custom: { email: false, phone: false }, extras: { ...NO_EXTRAS, hoaMax: 150, garageMin: 3 },
      search: "4+ bd in Gilbert",
      box: box({ areas: ["Gilbert", "Maricopa County"], priceMin: 450_000, priceMax: 700_000, minBeds: 4, minYear: 2005 }),
      portal: page(now, { alerts: "daily", channels: ["email"], lastSeenAt: new Date(now - 3 * 24 * HOUR).toISOString(), views: 5 }),
    },
    {
      id: "h3", name: "Priya Shah", email: "", phone: "(480) 555-0199", stage: "Lender Hand Off", ready: false, contactId: null, custom: { email: false, phone: false }, extras: { ...NO_EXTRAS, land: "lot_rent", lotRentMax: 800 },
      search: "Mobile homes in Mesa", box: box({ areas: ["Mesa"], priceMax: 250_000, minBeds: 2, propertyTypes: ["Mobile home"] }), portal: null,
    },
  ];
  const activity: ActivityRow[] = [
    { buyerId: "h1", name: "Maria Lopez", kind: "save", at: new Date(now - 60_000).toISOString(), mls: "6712877", address: "2410 N 117th Dr, Avondale", price: 485_000, status: "Active", link },
    { buyerId: "h1", name: "Maria Lopez", kind: "view", at: new Date(now - 3 * 60_000).toISOString(), mls: "6712877", address: "2410 N 117th Dr, Avondale", price: 485_000, status: "Active", link },
    { buyerId: "h1", name: "Maria Lopez", kind: "open", at: new Date(now - 5 * 60_000).toISOString(), mls: null, address: null, price: null, status: "", link },
  ];
  return { rows, activity };
}
