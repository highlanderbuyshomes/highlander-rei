import { redirect } from "next/navigation";
import { boardHref } from "@/lib/hub/boards";

/** List opens on Sellers (the nav lands here). */
export default function ListIndex() {
  redirect(boardHref("list", "sellers"));
}
