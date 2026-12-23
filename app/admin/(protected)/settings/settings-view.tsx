// Settings, drawn in the admin's shared look: tabs under the header, left-aligned cards. page.tsx loads the data.
import Link from "next/link";
import type { ComponentProps } from "react";
import type { HubSettings } from "@/lib/hub/settings";
import { addTeamMember, changePassword } from "./actions";
import GhlPanel from "./GhlPanel";
import ResoSyncPanel from "./ResoSyncPanel";
import DialerIntegrationPanel from "../dialer/DialerIntegrationPanel";
import HubSettingsPanel from "./HubSettingsPanel";
import DialerOutcomesPanel from "./DialerOutcomesPanel";
import type { Outcome } from "@/lib/hub/dialer";
import ArvAccuracyPanel from "./ArvAccuracyPanel";
import { btnPrimary, card, cardTitle, errBox, field, fieldLabel, okBox, pageNarrow, pill, subTab, subTabRow } from "../_ui/look";

export type SettingsTab = "password" | "team" | "connections" | "boards" | "dialer" | "arv" | "billing";

const TABS: { key: SettingsTab; label: string }[] = [
  { key: "password", label: "Password" },
  { key: "team", label: "Team" },
  { key: "connections", label: "API Connections" },
  { key: "boards", label: "Boards & Signups" },
  { key: "dialer", label: "Dialer" },
  { key: "arv", label: "ARV Accuracy" },
  { key: "billing", label: "Billing" },
];

const errorMsg: Record<string, string> = {
  mismatch: "Passwords do not match.",
  short: "New password must be at least 8 characters.",
  wrong: "Current password is incorrect.",
  invalid: "Name, email, and an 8+ character password are required.",
  sample: "Address, a 5-digit ZIP and a price are required.",
};


type Member = { id: string; name: string; email: string; role: string };
type ArvProps = ComponentProps<typeof ArvAccuracyPanel>;

export function SettingsView(p: {
  tab: SettingsTab;
  success?: string;
  error?: string;
  team: Member[];
  hubSettings: HubSettings | null;
  dialerOutcomes?: Outcome[] | null;
  arvRun: ArvProps["run"];
  arvSamples: ArvProps["samples"];
  dialerConfigured: boolean;
  pendingAssignments: number;
  resoConfigured: boolean;
  lastLiveSync: string | null;
  ghlWebhookConfigured: boolean;
}) {
  const { tab, success, error } = p;
  return (
    <>
      <nav aria-label="Settings sections" className={subTabRow}>
        {TABS.map(({ key, label }) => (
          <Link key={key} href={`/admin/settings?tab=${key}`} aria-current={tab === key ? "page" : undefined} className={subTab(tab === key)}>
            {label}
          </Link>
        ))}
      </nav>

      <div className={`${pageNarrow} space-y-4`}>
        {tab === "password" && (
          <>
            {success && <div className={okBox}>Password updated successfully.</div>}
            {error && <div className={errBox}>{errorMsg[error] ?? "Something went wrong."}</div>}
            <form action={changePassword} className={`${card} space-y-4 p-5 sm:p-6`}>
              <div>
                <h2 className={cardTitle}>Change password</h2>
                <p className="mt-0.5 text-sm text-muted">At least 8 characters.</p>
              </div>
              {[
                { name: "current", label: "Current password" },
                { name: "next", label: "New password" },
                { name: "confirm", label: "Confirm new password" },
              ].map(({ name, label }) => (
                <label key={name} className="block">
                  <span className={fieldLabel}>{label}</span>
                  <input name={name} type="password" required className={field} />
                </label>
              ))}
              <div className="flex justify-end pt-1">
                <button type="submit" className={btnPrimary}>
                  Update password
                </button>
              </div>
            </form>
          </>
        )}

        {tab === "team" && (
          <>
            {success && <div className={okBox}>{success === "reset" ? "Password reset — that account can log in with the new password now." : "Account created."}</div>}
            {error && <div className={errBox}>{errorMsg[error] ?? "Something went wrong."}</div>}

            <form action={addTeamMember} className={`${card} space-y-4 p-5 sm:p-6`}>
              <div>
                <h2 className={cardTitle}>Add team member</h2>
                <p className="mt-0.5 text-sm text-muted">
                  Callers only get access to the Dialer — everything else here stays admin-only. Reusing an existing email resets that account&apos;s password instead of creating a new one.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className={fieldLabel}>Name</span>
                  <input name="name" type="text" required className={field} />
                </label>
                <label className="block">
                  <span className={fieldLabel}>Email</span>
                  <input name="email" type="email" required className={field} />
                </label>
                <label className="block">
                  <span className={fieldLabel}>Temporary password</span>
                  <input name="password" type="text" required className={field} />
                </label>
                <label className="block">
                  <span className={fieldLabel}>Role</span>
                  <select name="role" defaultValue="caller" className={field}>
                    <option value="caller">Caller (Dialer only)</option>
                    <option value="admin">Admin (full access)</option>
                  </select>
                </label>
              </div>
              <div className="flex justify-end pt-1">
                <button type="submit" className={btnPrimary}>
                  Create account
                </button>
              </div>
            </form>

            <div className={`overflow-hidden ${card}`}>
              <div className="border-b border-line px-5 py-3">
                <h2 className={cardTitle}>Team</h2>
              </div>
              <ul className="divide-y divide-line">
                {p.team.map((member) => (
                  <li key={member.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-navy/10 text-[11px] font-semibold text-navy">
                        {member.name
                          .split(/\s+/)
                          .map((w) => w[0])
                          .join("")
                          .slice(0, 2)
                          .toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-ink">{member.name}</div>
                        <div className="truncate text-xs text-muted">{member.email}</div>
                      </div>
                    </div>
                    <span className={`capitalize ${pill(member.role === "admin" ? "navy" : "gray")}`}>{member.role}</span>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}

        {tab === "boards" && p.hubSettings && <HubSettingsPanel s={p.hubSettings} ok={success} err={error} />}

        {tab === "dialer" && p.dialerOutcomes && <DialerOutcomesPanel outcomes={p.dialerOutcomes} ok={success} err={error} />}

        {tab === "arv" && (
          <>
            {success && <div className={okBox}>{success === "run" ? "Accuracy run finished." : "Sample added — it's scored on the next run."}</div>}
            {error && <div className={errBox}>{errorMsg[error] ?? "Something went wrong."}</div>}
            <ArvAccuracyPanel run={p.arvRun} samples={p.arvSamples} />
          </>
        )}

        {tab === "connections" && (
          <>
            <DialerIntegrationPanel configured={p.dialerConfigured} initialPending={p.pendingAssignments} />
            <ResoSyncPanel configured={p.resoConfigured} lastLiveSync={p.lastLiveSync} />
            <GhlPanel configured={p.ghlWebhookConfigured} />
            <div className={`${card} px-6 py-10 text-center`}>
              <h2 className={cardTitle}>More connections</h2>
              <p className="mt-1 text-sm text-muted">Coming soon — manage Apify connections here.</p>
            </div>
          </>
        )}

        {tab === "billing" && (
          <div className={`${card} px-6 py-10 text-center`}>
            <h2 className={cardTitle}>Billing</h2>
            <p className="mt-1 text-sm text-muted">Coming soon.</p>
          </div>
        )}
      </div>
    </>
  );
}
