// Marketing: cold-email recipients and history, and website signups.
import type { ColdContact, ColdEmailLog } from "@/lib/hub/cold-email";
import type { Signup } from "@/lib/hub/signups";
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
