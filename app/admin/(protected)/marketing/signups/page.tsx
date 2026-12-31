import type { Metadata } from "next";
import { connection } from "next/server";
import { requireHubAdmin } from "@/lib/hub/auth";
import { listSignups } from "@/lib/hub/signups";
import { MarketingShell } from "../marketing-shell";
import { SignupsView } from "../signups-view";

export const metadata: Metadata = { title: "Website signups | Steven Culebro · eXp Realty" };

export default async function SignupsPage() {
  await requireHubAdmin();
  await connection();
  return (
    <MarketingShell tab="signups">
      <SignupsView signups={await listSignups()} />
    </MarketingShell>
  );
}
