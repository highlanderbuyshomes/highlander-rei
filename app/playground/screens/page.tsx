import { notFound } from "next/navigation";
import { SCREENS } from "../_screens";
import { PlaygroundIndex } from "../_ui/index-view";

/** Dev-only index of every admin screen on sample data. 404 in any other environment. */
export default function PlaygroundPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <PlaygroundIndex screens={SCREENS} />;
}
