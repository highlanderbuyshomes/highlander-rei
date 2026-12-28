"use client";

import { useState, useTransition } from "react";
import { PERMISSION_TEMPLATES, fillPermission, type FbDeal } from "@/lib/fb-deals/model";
import { phone as fmtPhone } from "@/lib/hub/format";
import { btnPrimary, btnSecondary, errBox, field, fieldLabel, pill } from "../../_ui/look";
import { Menu } from "../../dialer/_ui/bits";
import { askAgentPermission, markAgentAnswer, type PermissionKit } from "../actions";

const TEMPLATE_OPTIONS = [...PERMISSION_TEMPLATES.map((t) => ({ value: t.id, label: t.label })), { value: "custom", label: "Write my own" }];

function ago(iso: string | null) {
  if (!iso) return "";
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return m < 1 ? "just now" : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`;
}

/**
 * Step 1 of a Facebook post: text the listing agent for their okay. Their reply comes back on the Telnyx
 * number and moves the deal on by itself; "They said yes / no" covers a call or an email.
 * `kit` null (Deals page panel): shows the status and the yes/no buttons only.
 */
export function AgentPermission({ deal, kit, onDeal }: { deal: FbDeal; kit: PermissionKit | null; onDeal: (d: FbDeal) => void }) {
  const p = deal.permission;
  const [composing, setComposing] = useState(!p);
  const [agentIdx, setAgentIdx] = useState(0);
  const [template, setTemplate] = useState<string>(PERMISSION_TEMPLATES[0].id);
  const [from, setFrom] = useState(kit?.defaultFrom ?? "");
  const agent = kit?.agents[agentIdx];
  const fill = (t: string) => fillPermission(PERMISSION_TEMPLATES.find((x) => x.id === t)?.text ?? "", { agentName: agent?.name ?? "", me: kit?.me ?? "Steven", address: deal.address, city: deal.city });
  const [text, setText] = useState(() => fill(PERMISSION_TEMPLATES[0].id));
  const [error, setError] = useState("");
  const [busy, start] = useTransition();

  const mark = (answer: "yes" | "no") =>
    start(async () => {
      const d = await markAgentAnswer(deal.id, answer);
      if (d) onDeal(d);
    });

  const status = p ? (
    <div className="rounded-xl border border-line bg-canvas/60 p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium text-ink">{p.agentName}</div>
          <div className="text-xs text-muted">
            {p.agentPhone ? `${fmtPhone(p.agentPhone)} · ` : ""}
            {p.text ? `texted ${ago(p.sentAt)}` : "marked by you"}
          </div>
        </div>
        {p.answer === "yes" ? <span className={pill("green")}>Said yes</span> : p.answer === "no" ? <span className={pill("red")}>Said no</span> : p.reply ? <span className={pill("amber")}>Needs a look</span> : <span className={pill("gray")}>No reply yet</span>}
      </div>
      {p.text && <p className="mt-2.5 rounded-lg bg-white px-3 py-2 text-[13px] leading-relaxed text-ink/75">{p.text}</p>}
      {p.reply && (
        <p className="mt-2 rounded-lg bg-navy/[0.06] px-3 py-2 text-[13px] leading-relaxed text-ink">
          <b>{p.agentName.split(" ")[0]}:</b> {p.reply}
          <span className="ml-1 text-xs text-muted">{ago(p.replyAt)}</span>
        </p>
      )}
      {p.answer === "unclear" && <p className="mt-2 text-xs text-amber-700">Couldn&apos;t tell if that&apos;s a yes. Read it and mark it below.</p>}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {p.answer !== "yes" && (
          <button type="button" className={btnSecondary} disabled={busy} onClick={() => mark("yes")}>
            They said yes
          </button>
        )}
        {p.answer !== "no" && (
          <button type="button" className={btnSecondary} disabled={busy} onClick={() => mark("no")}>
            They said no
          </button>
        )}
        {kit && !composing && (
          <button type="button" className="ml-auto text-xs font-medium text-navy hover:underline" onClick={() => setComposing(true)}>
            Text again
          </button>
        )}
      </div>
    </div>
  ) : null;

  if (!kit) return status ?? <p className="text-sm text-muted">The listing agent hasn&apos;t been asked yet. Open the package to text them.</p>;

  return (
    <div className="space-y-3">
      {status}
      {composing &&
        (kit.problem ? (
          <div className="space-y-2">
            <div className={`${errBox} !px-3 !py-2 text-xs`}>{kit.problem}</div>
            {!p && (
              <button type="button" className={btnSecondary} disabled={busy} onClick={() => mark("yes")}>
                I already have their okay
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {kit.agents.length > 1 ? (
              <div>
                <span className={fieldLabel}>Agent</span>
                <Menu
                  title="Agent"
                  label={`${agent?.name} · ${agent?.role}`}
                  options={kit.agents.map((a, i) => ({ value: String(i), label: a.name, hint: a.role === "Listing agent" ? "Listing" : "Co-listing" }))}
                  value={[String(agentIdx)]}
                  onChange={([v]) => {
                    const i = Number(v ?? 0);
                    setAgentIdx(i);
                    if (template !== "custom") setText(fillPermission(PERMISSION_TEMPLATES.find((x) => x.id === template)?.text ?? "", { agentName: kit.agents[i].name, me: kit.me, address: deal.address, city: deal.city }));
                  }}
                  className="w-full"
                />
              </div>
            ) : (
              <div className="text-sm text-ink">
                {agent?.name} <span className="text-muted">· {fmtPhone(agent?.phone ?? "")}</span>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <span className={fieldLabel}>Message</span>
                <Menu
                  title="Message"
                  label={TEMPLATE_OPTIONS.find((o) => o.value === template)?.label ?? "Message"}
                  options={TEMPLATE_OPTIONS}
                  value={[template]}
                  onChange={([t]) => {
                    if (!t) return;
                    setTemplate(t);
                    if (t !== "custom") setText(fill(t));
                  }}
                  className="w-full"
                />
              </div>
              <div>
                <span className={fieldLabel}>Text from</span>
                <Menu title="Text from" icon="phone" label={from ? fmtPhone(from) : "Pick a number"} options={kit.lines.map((l) => ({ value: l.number, label: fmtPhone(l.number), hint: l.label }))} value={[from]} onChange={([n]) => n && setFrom(n)} align="right" className="w-full" />
              </div>
            </div>
            <textarea
              className={`${field} h-auto min-h-[112px] py-2 leading-relaxed`}
              value={text}
              maxLength={640}
              onChange={(e) => {
                setText(e.target.value);
                setTemplate("custom");
              }}
            />
            {error && <div className={`${errBox} !px-3 !py-2 text-xs`}>{error}</div>}
            <div className="flex items-center gap-2">
              <button
                type="button"
                className={btnPrimary}
                disabled={busy || !agent || !from || !text.trim()}
                onClick={() =>
                  start(async () => {
                    setError("");
                    const r = await askAgentPermission(deal, { agentName: agent!.name, agentPhone: agent!.phone, from, template, text });
                    if ("error" in r) setError(r.error);
                    else {
                      setComposing(false);
                      onDeal(r.deal);
                    }
                  })
                }
              >
                {busy ? "Sending…" : p ? "Text again" : "Text the agent"}
              </button>
              {p && (
                <button type="button" className={btnSecondary} onClick={() => setComposing(false)}>
                  Cancel
                </button>
              )}
              <span className="text-xs text-muted">{text.length}/640</span>
            </div>
          </div>
        ))}
    </div>
  );
}
