import { getSessionUser } from "@/lib/session";
import { getUser } from "./users";

/** Full name of whoever is signed in, for logs. (THC read it from REsimpli's user list.) */
export async function viewerName() {
  const session = await getSessionUser();
  const u = session ? await getUser(session.userId).catch(() => null) : null;
  return u?.name || "Team";
}
