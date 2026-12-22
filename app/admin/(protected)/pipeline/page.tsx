import { redirect } from "next/navigation";

/** Pipeline opens on Sellers (the nav and old /admin/buyers links land here). */
export default function PipelinePage() {
  redirect("/admin/pipeline/sellers");
}
