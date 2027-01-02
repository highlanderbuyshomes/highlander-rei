import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { userAgent } from "next/server";
import { boardHref } from "@/lib/hub/boards";

/** Phones get the one all-boards Inbox; computers open on Sellers, with the boards in the rail. */
export default async function InboxIndex() {
  const { device } = userAgent({ headers: await headers() });
  redirect(device.type === "mobile" ? "/admin/inbox/all" : boardHref("inbox", "sellers"));
}
