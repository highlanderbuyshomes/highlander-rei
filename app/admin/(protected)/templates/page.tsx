import { redirect } from "next/navigation";

export default function TemplatesRedirect() {
  redirect("/admin/settings?tab=templates");
}
