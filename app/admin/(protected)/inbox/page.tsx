import { redirect } from "next/navigation";
import { boardHref } from "@/lib/hub/boards";

/** Inbox opens on Sellers (the nav lands here). */
export default function InboxIndex() {
  redirect(boardHref("inbox", "sellers"));
}
