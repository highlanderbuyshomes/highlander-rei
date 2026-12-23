// Made-up Arizona contacts for the playground. Every name, phone (555-01xx) and email (example.com) is fictional.
import type { BoardKey } from "@/lib/hub/boards";

export type Person = {
  id: string;
  name: string;
  company: string | null;
  phone: string;
  email: string;
  street: string;
  city: string;
  zip: string;
  source: string;
  tags: string[];
};

const CITIES: [string, string][] = [
  ["Phoenix", "85016"],
  ["Mesa", "85203"],
  ["Scottsdale", "85251"],
  ["Tempe", "85281"],
  ["Chandler", "85224"],
  ["Gilbert", "85234"],
  ["Glendale", "85301"],
  ["Peoria", "85345"],
  ["Surprise", "85374"],
  ["Goodyear", "85338"],
  ["Tucson", "85711"],
  ["Avondale", "85323"],
];

const STREETS = [
  "E Camelback Rd", "W Indian School Rd", "N 32nd St", "E McDowell Rd", "S Gilbert Rd", "W Bell Rd",
  "E Baseline Rd", "N Scottsdale Rd", "W Thunderbird Rd", "E University Dr", "S Alma School Rd", "N 7th Ave",
];

const FIRST = [
  "Maria", "James", "Linda", "Robert", "Ana", "David", "Karen", "Luis", "Patricia", "Michael", "Rosa", "Daniel",
  "Teresa", "Kevin", "Sandra", "Carlos", "Denise", "Brian", "Yolanda", "Greg", "Monica", "Arturo", "Shelby", "Trent",
];
const LAST = [
  "Alvarez", "Whitfield", "Okafor", "Brennan", "Delgado", "Hutchins", "Nakamura", "Ruiz", "Callahan", "Begay",
  "Morrow", "Estrada", "Lindqvist", "Patel", "Tsosie", "Garrity", "Valenzuela", "Pruitt", "Sandoval", "Kowalski",
];

const COMPANIES: Record<BoardKey, (string | null)[]> = {
  sellers: [null],
  buyers: ["Saguaro Home Buyers LLC", "Desert Ridge Capital", "Copper State Rehab", null, "Mesa Flip Co", "Valley Cash Offers", null, "Red Rock Holdings"],
  agents: ["Sonoran Realty Group", "Camelback Properties", "Grand Canyon Realty", "Superstition Homes", "Cactus Flat Realty"],
  investors: ["Ironwood Private Lending", null, "Mogollon Partners", "Agave Fund I", null, "Pinnacle Peak Capital"],
};

const SOURCES: Record<BoardKey, string[]> = {
  sellers: ["Website form", "Direct mail", "PPC", "Cold call", "Referral"],
  buyers: ["Buyer signup", "Cash buyer list", "Facebook group", "Referral"],
  agents: ["Agent outreach", "MLS expired", "Referral"],
  investors: ["Investor call", "Meetup", "Referral"],
};

const TAGS: Record<BoardKey, string[][]> = {
  sellers: [["motivated"], ["probate"], ["vacant", "tired landlord"], ["pre-foreclosure"], []],
  buyers: [["mesa", "phoenix", "cash"], ["scottsdale", "vip"], ["glendale", "peoria"], ["tucson"], ["chandler", "gilbert", "hard money"]],
  agents: [["listing agent"], ["investor friendly"], ["expired listings"], []],
  investors: [["private lender"], ["jv partner"], ["passive"], []],
};

const pick = <T,>(xs: T[], i: number) => xs[i % xs.length];
const slug = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "");

/** `count` people for a board, the same every time. */
export function people(board: BoardKey, count = 14): Person[] {
  const offset = { sellers: 0, buyers: 5, agents: 11, investors: 17 }[board];
  return Array.from({ length: count }, (_, i) => {
    const n = i + offset;
    const name = `${pick(FIRST, n * 7 + 3)} ${pick(LAST, n * 3 + 1)}`;
    const [city, zip] = pick(CITIES, n * 5 + 2);
    return {
      id: `${board}-${i + 1}`,
      name,
      company: pick(COMPANIES[board], i),
      phone: `+1${pick(["602", "480", "623", "520"], n)}55501${String(10 + ((n * 7) % 90)).padStart(2, "0")}`,
      email: `${slug(name)}@example.com`,
      street: `${1200 + ((n * 487) % 8800)} ${pick(STREETS, n * 3)}`,
      city,
      zip,
      source: pick(SOURCES[board], i),
      tags: pick(TAGS[board], i),
    };
  });
}

export const addressOf = (p: Person) => `${p.street}, ${p.city}, AZ ${p.zip}`;
