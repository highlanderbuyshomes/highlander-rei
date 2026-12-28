"use client";

/* eslint-disable @next/next/no-img-element -- listing photos are remote MLS media */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { PermissionRecords } from "./permission-records";
import { INQUIRY_KIND_LABEL, INQUIRY_LABEL, STATUS_LABEL, STATUS_STEP, cleared, money, whereLabel, type FbDeal, type FbGroup, type FbInquiry, type FbStatus, type InquiryStatus, type PermissionRecord } from "@/lib/fb-deals/model";
import { avatar, btnDanger, btnPrimary, btnSecondary, card, chip, errBox, iconBtn, pageWide, pill, statLabel, statValue, subTab, subTabRow, th, type Tone } from "../../_ui/look";
import { deleteFbDeal, grokReply, inquiryToGhl, repostFbDeal, setAutoQueueOnYes, setInquiryStatus, type ListingSeed } from "../actions";
import { GroupPosts } from "./group-posts";
import { GrokConnector } from "./grok-connector";
import { AgentPermission } from "./agent-permission";
import { PackageDrawer } from "./package-drawer";
import { FacebookGlyph } from "./post-preview";

const STATUS_TONE: Record<FbStatus, Tone> = { draft: "gray", asking: "amber", agent_ok: "green", declined: "red", queued: "navy", posted: "green" };
const INQ_TONE: Record<InquiryStatus, Tone> = { new: "amber", replied: "navy", ghl: "green" };

function ago(iso: string | null) {
  if (!iso) return "";
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d < 7 ? `${d}d ago` : new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

const seedOf = (d: FbDeal): ListingSeed => ({ listingId: d.listingId, mlsNumber: d.mlsNumber, address: d.address, city: d.city, zip: d.zip, subdivision: null, price: d.price, arv: d.arv, beds: d.beds, baths: d.baths, sqft: d.sqft, reasons: d.reasons });

export function DealsView({
  deals,
  inquiries,
  records,
  tab,
  autoQueue,
  groups,
  connectorUrl,
  xaiReady,
}: {
  deals: FbDeal[];
  inquiries: FbInquiry[];
  records: PermissionRecord[];
  tab: "deals" | "inquiries" | "permissions";
  autoQueue: boolean;
  groups: FbGroup[];
  connectorUrl: string | null;
  xaiReady: boolean;
}) {
  const router = useRouter();
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState<FbDeal | null>(null);
  const [filter, setFilter] = useState<InquiryStatus | "all">("all");
  const byDeal = useMemo(() => {
    const m = new Map<string, FbInquiry[]>();
    for (const i of inquiries) m.set(i.dealId, [...(m.get(i.dealId) ?? []), i]);
    return m;
  }, [inquiries]);
  const dealOf = (id: string) => deals.find((d) => d.id === id);
  const newCount = inquiries.filter((i) => i.status === "new").length;
  const open = openId ? dealOf(openId) : undefined;

  const tiles: [string, string | number, string][] = [
    ["Waiting on agents", deals.filter((d) => d.status === "asking").length, `${deals.filter((d) => d.status === "agent_ok").length} said yes, ready for Grok`],
    ["Posted by Grok", deals.filter((d) => d.status === "posted").length, `${deals.filter((d) => d.status === "queued").length} waiting in the queue`],
    ["Inquiries", inquiries.length, `${newCount} new`],
    ["Added to GHL", inquiries.filter((i) => i.status === "ghl").length, "as buyers"],
  ];
  const shown = filter === "all" ? inquiries : inquiries.filter((i) => i.status === filter);

  return (
    <>
      <nav aria-label="Deals sections" className={subTabRow}>
        <Link href="/admin/deals" className={subTab(tab === "deals")} aria-current={tab === "deals" ? "page" : undefined}>
          Facebook deals
        </Link>
        <Link href="/admin/deals?tab=inquiries" className={`${subTab(tab === "inquiries")} inline-flex items-center gap-1.5`} aria-current={tab === "inquiries" ? "page" : undefined}>
          Inquiries
          {newCount > 0 && <span className="rounded-full bg-[#1877f2] px-1.5 text-[11px] font-semibold leading-[18px] text-white">{newCount}</span>}
        </Link>
        <Link href="/admin/deals?tab=permissions" className={subTab(tab === "permissions")} aria-current={tab === "permissions" ? "page" : undefined}>
          Permission records
        </Link>
      </nav>

      <div className={`${pageWide} space-y-4`}>
        <AutoQueue on={autoQueue} onChanged={() => router.refresh()} />
        <GrokConnector url={connectorUrl} xaiReady={xaiReady} />

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {tiles.map(([label, value, hint]) => (
            <div key={label} className={`${card} px-4 py-3.5`}>
              <div className={statLabel}>{label}</div>
              <div className={statValue}>{value}</div>
              <div className="mt-0.5 text-xs text-muted">{hint}</div>
            </div>
          ))}
        </div>

        {tab === "permissions" ? (
          <PermissionRecords records={records} />
        ) : tab === "deals" ? (
          <div className={`${card} overflow-x-auto`}>
            {deals.length === 0 ? (
              <Empty title="No deals packaged yet" detail="Open Deal Search and click the Facebook icon on a listing to package it." action={{ href: "/admin/search", label: "Go to Deal Search" }} />
            ) : (
              <table className="w-full min-w-[820px] text-sm">
                <thead>
                  <tr className="border-b border-line">
                    {["Deal", "Status", "Posted to", "Reach", "Inquiries", ""].map((h) => (
                      <th key={h} className={`${th} px-4 py-2.5 text-left`}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {deals.map((d) => {
                    const list = byDeal.get(d.id) ?? [];
                    const fresh = list.filter((i) => i.status === "new").length;
                    return (
                      <tr key={d.id} onClick={() => setOpenId(d.id)} className="cursor-pointer border-b border-line last:border-0 hover:bg-canvas/60">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <Thumb src={d.cover} />
                            <div className="min-w-0">
                              <div className="truncate font-medium text-ink">
                                {d.city} · {d.area}
                              </div>
                              <div className="truncate text-xs text-muted">
                                {d.address} · {money(d.price)} · ARV {money(d.arv)}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={pill(STATUS_TONE[d.status])}>{STATUS_LABEL[d.status]}</span>
                          <Steps n={STATUS_STEP[d.status]} />
                        </td>
                        <td className="px-4 py-3 text-ink/80">{d.status === "posted" ? whereLabel(d.where) : <span className="text-muted">Not posted yet</span>}</td>
                        <td className="px-4 py-3 tabular-nums text-ink/80">{d.reach != null ? `${d.reach.toLocaleString("en-US")} people` : <span className="text-muted">—</span>}</td>
                        <td className="px-4 py-3">
                          {list.length ? (
                            <span className="inline-flex items-center gap-1.5 font-medium tabular-nums text-ink">
                              {list.length}
                              {fresh > 0 && <span className={pill("amber")}>{fresh} new</span>}
                            </span>
                          ) : (
                            <span className="text-muted">None yet</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right text-muted">›</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {(["all", "new", "replied", "ghl"] as const).map((f) => (
                <button key={f} type="button" className={chip(filter === f)} onClick={() => setFilter(f)}>
                  {f === "all" ? "All" : INQUIRY_LABEL[f]}
                  <span className="text-xs tabular-nums text-muted">{f === "all" ? inquiries.length : inquiries.filter((i) => i.status === f).length}</span>
                </button>
              ))}
            </div>
            <div className={`${card} overflow-x-auto`}>
              {shown.length === 0 ? (
                <Empty title={inquiries.length ? "Nothing here" : "No inquiries yet"} detail="Grok adds every comment and message on your deal posts here as they come in." />
              ) : (
                <table className="w-full min-w-[900px] text-sm">
                  <thead>
                    <tr className="border-b border-line">
                      {["Who", "Deal", "What they said", "Where", "Status", ""].map((h) => (
                        <th key={h} className={`${th} px-4 py-2.5 text-left`}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((i) => {
                      const d = dealOf(i.dealId);
                      return (
                        <tr key={i.id} className="border-b border-line align-top last:border-0">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <span className={avatar}>{initials(i.name)}</span>
                              <div className="min-w-0">
                                <div className="truncate font-medium text-ink">{i.name}</div>
                                <div className="text-xs text-muted">{ago(i.at)}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {d ? (
                              <button type="button" className="text-left text-ink hover:underline" onClick={() => setOpenId(d.id)}>
                                {d.city} · {d.area}
                              </button>
                            ) : (
                              <span className="text-muted">{i.dealId ? "Removed" : "Didn't say which"}</span>
                            )}
                          </td>
                          <td className="max-w-[340px] px-4 py-3 text-ink/85">{i.text}</td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1 text-ink/80">
                              {i.kind === "text" ? (
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5 text-muted" aria-hidden>
                                  <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" strokeLinejoin="round" />
                                </svg>
                              ) : (
                                <FacebookGlyph className="h-3.5 w-3.5 text-[#1877f2]" />
                              )}
                              {INQUIRY_KIND_LABEL[i.kind]}
                            </span>
                            <div className="text-xs text-muted">{i.source}</div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={pill(INQ_TONE[i.status])}>{INQUIRY_LABEL[i.status]}</span>
                          </td>
                          <td className="px-4 py-3">
                            <InquiryActions inq={i} postUrl={d?.postUrl ?? null} compact onDone={() => router.refresh()} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </div>

      {open && <DealPanel deal={open} groups={groups} inquiries={byDeal.get(open.id) ?? []} onClose={() => setOpenId(null)} onEdit={() => setEditing(open)} onChanged={() => router.refresh()} />}
      {editing && (
        <PackageDrawer
          seed={seedOf(editing)}
          onClose={() => setEditing(null)}
          onSaved={() => router.refresh()}
        />
      )}
    </>
  );
}

function DealPanel({ deal, groups, inquiries, onClose, onEdit, onChanged }: { deal: FbDeal; groups: FbGroup[]; inquiries: FbInquiry[]; onClose: () => void; onEdit: () => void; onChanged: () => void }) {
  const [busy, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);
  const steps: [string, string][] = [
    ["Agent asked", deal.permission?.sentAt ? ago(deal.permission.sentAt) : "Not yet"],
    ["Agent okay", deal.status === "declined" ? "Said no" : deal.permission?.answer === "yes" ? "Said yes" : "Waiting"],
    ["Queued", STATUS_STEP[deal.status] >= 3 ? "With Grok" : "—"],
    ["Posted", deal.postedAt ? ago(deal.postedAt) : "—"],
  ];
  return createPortal(
    <div className="fixed inset-0 z-[55]">
      <div className="absolute inset-0 bg-ink/30 backdrop-blur-[2px]" onClick={onClose} />
      <aside role="dialog" aria-label="Deal inquiries" className="absolute inset-y-0 right-0 flex w-[min(560px,100vw)] flex-col bg-white shadow-[0_24px_60px_-16px_rgba(17,17,16,0.3)] animate-[hl-fade_.18s_ease]">
        <header className="flex items-center gap-3 border-b border-line px-5 py-3.5">
          <Thumb src={deal.cover} />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[15px] font-semibold text-ink">
              {deal.city} · {deal.area}
            </h2>
            <p className="truncate text-xs text-muted">
              {deal.address} · {money(deal.price)} · ARV {money(deal.arv)}
            </p>
          </div>
          <span className={pill(STATUS_TONE[deal.status])}>{STATUS_LABEL[deal.status]}</span>
          <button type="button" className={iconBtn} onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </header>
        <div className="grid grid-cols-4 gap-3 border-b border-line px-5 py-3.5">
          {steps.map(([t, sub], k) => (
            <div key={t} className={`border-t-[3px] pt-1.5 text-xs ${STATUS_STEP[deal.status] > k ? "border-navy font-semibold text-ink" : "border-line text-muted"}`}>
              {t}
              <span className="block font-normal text-muted">{sub}</span>
            </div>
          ))}
        </div>
        <div className="flex-1 overflow-y-auto px-5">
          <div className="border-b border-line py-4">
            <div className={`${th} mb-2.5`}>Listing agent&apos;s okay</div>
            <AgentPermission deal={deal} kit={null} onDeal={() => onChanged()} />
          </div>
          <div className="border-b border-line py-4">
            <div className={`${th} mb-2.5`}>Post to groups</div>
            <GroupPosts key={deal.id} deal={deal} groups={groups} onChanged={onChanged} />
          </div>
          <div className="flex items-center justify-between py-3">
            <span className={th}>Inquiries · {inquiries.length}</span>
            {deal.postUrl && (
              <a href={deal.postUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-navy hover:underline">
                Open the post ↗
              </a>
            )}
          </div>
          {inquiries.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">No inquiries yet. Grok adds comments and messages here as they come in.</p>
          ) : (
            inquiries.map((i) => (
              <div key={i.id} className="border-t border-line py-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className={avatar}>{initials(i.name)}</span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-ink">{i.name}</div>
                      <div className="truncate text-xs text-muted">
                        {INQUIRY_KIND_LABEL[i.kind]} · {i.source} · {ago(i.at)}
                      </div>
                    </div>
                  </div>
                  <span className={pill(INQ_TONE[i.status])}>{INQUIRY_LABEL[i.status]}</span>
                </div>
                <p className="my-2 text-sm leading-relaxed text-ink/85">{i.text}</p>
                {i.grokReply && (
                  <p className="mb-2 rounded-lg bg-canvas px-3 py-2 text-[13px] leading-relaxed text-ink/75">
                    <b className="text-ink">Grok:</b> {i.grokReply}
                  </p>
                )}
                <InquiryActions inq={i} postUrl={deal.postUrl} onDone={onChanged} />
              </div>
            ))
          )}
        </div>
        <footer className="flex items-center gap-2 border-t border-line px-5 py-3">
          {confirm ? (
            <>
              <span className="mr-auto text-sm text-ink">Remove this deal and its inquiries?</span>
              <button type="button" className={btnSecondary} onClick={() => setConfirm(false)}>
                Keep
              </button>
              <button
                type="button"
                className={btnDanger}
                disabled={busy}
                onClick={() =>
                  start(async () => {
                    await deleteFbDeal(deal.id);
                    onClose();
                    onChanged();
                  })
                }
              >
                Remove
              </button>
            </>
          ) : (
            <>
              <button type="button" className={`${btnDanger} mr-auto`} onClick={() => setConfirm(true)}>
                Remove
              </button>
              <button type="button" className={btnSecondary} onClick={onEdit}>
                Edit package
              </button>
              <button
                type="button"
                className={btnPrimary}
                disabled={busy || deal.status === "queued" || !cleared(deal.status)}
                title={cleared(deal.status) ? undefined : "Grok gets it once the listing agent says yes"}
                onClick={() =>
                  start(async () => {
                    await repostFbDeal(deal.id);
                    onChanged();
                  })
                }
              >
                {deal.status === "queued" ? "In Grok's queue" : deal.status === "posted" ? "Ask Grok to repost" : deal.status === "declined" ? "Agent said no" : "Send to Grok"}
              </button>
            </>
          )}
        </footer>
      </aside>
    </div>,
    (document.querySelector(".hl-admin") as HTMLElement | null) ?? document.body,
  );
}

function InquiryActions({ inq, postUrl, compact = false, onDone }: { inq: FbInquiry; postUrl: string | null; compact?: boolean; onDone: () => void }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const small = "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-white px-2.5 text-xs font-medium text-ink transition-colors hover:bg-canvas disabled:opacity-50";
  return (
    <div className={compact ? "flex flex-wrap justify-end gap-1.5" : "flex flex-wrap gap-1.5"}>
      {inq.phone && (
        <a className={small} href={`tel:${inq.phone}`}>
          Call
        </a>
      )}
      {inq.status !== "ghl" && (
        <button
          type="button"
          className={small}
          disabled={busy}
          title={inq.phone || inq.email ? "Add them to GHL as a buyer lead" : "No phone or email yet"}
          onClick={() =>
            start(async () => {
              const r = await inquiryToGhl(inq.id);
              setError(r.ok ? "" : (r.error ?? "Didn't work."));
              if (r.ok) onDone();
            })
          }
        >
          {busy ? "Adding…" : "Add to GHL as buyer"}
        </button>
      )}
      {inq.status === "new" && (
        <button
          type="button"
          className={small}
          disabled={busy}
          onClick={() =>
            start(async () => {
              await setInquiryStatus(inq.id, "replied");
              onDone();
            })
          }
        >
          Mark handled
        </button>
      )}
      <button
        type="button"
        className={small}
        disabled={busy}
        title="Grok drafts a reply for you to copy. Nothing is sent."
        onClick={() =>
          start(async () => {
            const r = await grokReply(inq.id);
            setError(r.error ?? "");
            setDraft(r.text ?? "");
          })
        }
      >
        {busy ? "…" : "Draft reply"}
      </button>
      {!compact && postUrl && (
        <a className={small} href={postUrl} target="_blank" rel="noopener noreferrer">
          Reply in Facebook ↗
        </a>
      )}
      {draft && (
        <div className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-left text-xs text-ink">
          <p className="whitespace-pre-wrap">{draft}</p>
          <div className="mt-1.5 flex gap-3">
            <button type="button" className="font-medium text-navy hover:underline" onClick={() => navigator.clipboard?.writeText(draft).catch(() => {})}>
              Copy
            </button>
            <button type="button" className="text-muted hover:text-ink" onClick={() => setDraft("")}>
              Dismiss
            </button>
          </div>
        </div>
      )}
      {error && <div className={`${errBox} w-full !px-3 !py-2 text-xs`}>{error}</div>}
    </div>
  );
}

function AutoQueue({ on, onChanged }: { on: boolean; onChanged: () => void }) {
  const [busy, start] = useTransition();
  return (
    <div className={`${card} flex items-center gap-3 px-4 py-3`}>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        disabled={busy}
        onClick={() =>
          start(async () => {
            await setAutoQueueOnYes(!on);
            onChanged();
          })
        }
        className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors disabled:opacity-50 ${on ? "bg-navy" : "bg-ink/15"}`}
      >
        <span className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${on ? "translate-x-4" : ""}`} />
      </button>
      <div className="min-w-0">
        <div className="text-sm font-medium text-ink">Send to Grok as soon as the agent says yes</div>
        <div className="text-xs text-muted">{on ? "On: a clear yes goes straight to Grok's queue. Unclear replies still wait for you." : "Off: a yes waits for you to press Send to Grok."}</div>
      </div>
    </div>
  );
}

function Thumb({ src }: { src: string | null }) {
  return src ? <img src={src} alt="" className="h-11 w-16 shrink-0 rounded-lg object-cover" /> : <span className="grid h-11 w-16 shrink-0 place-items-center rounded-lg bg-canvas text-[#1877f2]"><FacebookGlyph /></span>;
}

function Steps({ n }: { n: number }) {
  return (
    <div className="mt-1.5 flex gap-1">
      {[1, 2, 3, 4].map((k) => (
        <i key={k} className={`h-[3px] w-5 rounded-full ${n >= k ? "bg-navy" : "bg-line"}`} />
      ))}
    </div>
  );
}

function Empty({ title, detail, action }: { title: string; detail: string; action?: { href: string; label: string } }) {
  return (
    <div className="flex flex-col items-center gap-1.5 px-6 py-14 text-center">
      <span className="mb-1 grid h-10 w-10 place-items-center rounded-full bg-[#1877f2]/10 text-[#1877f2]">
        <FacebookGlyph />
      </span>
      <strong className="text-sm text-ink">{title}</strong>
      <span className="max-w-sm text-sm text-muted">{detail}</span>
      {action && (
        <Link href={action.href} className={`${btnSecondary} mt-2`}>
          {action.label}
        </Link>
      )}
    </div>
  );
}
