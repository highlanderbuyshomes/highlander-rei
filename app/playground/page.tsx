import { notFound, redirect } from "next/navigation";

/** Dev-only: open straight into the admin as it looks for real. The screen list lives at /playground/screens. */
export default function PlaygroundPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  redirect("/playground/dashboard");
}
