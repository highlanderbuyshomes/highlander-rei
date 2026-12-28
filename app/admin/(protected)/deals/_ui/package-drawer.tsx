"use client";

/* eslint-disable @next/next/no-img-element -- listing photos are remote MLS media */
import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { FB_TAGS, STATUS_LABEL, WHEN_LABEL, cleared, courtesyLine, defaultCaption, postCaption, type FbDeal, type FbWhen } from "@/lib/fb-deals/model";
import { btnPrimary, btnSecondary, field, fieldLabel, iconBtn, pill, seg, segItem } from "../../_ui/look";
import { Menu } from "../../dialer/_ui/bits";
import { grokCaption, openFbPackage, saveFbPackage, type ListingSeed, type PermissionKit } from "../actions";
import { AgentPermission } from "./agent-permission";
import { FacebookGlyph, FbPost } from "./post-preview";
import { BuyerView } from "./buyer-view";
import { OverrideCard } from "./override-card";

const TAG_OPTIONS = FB_TAGS.map((t) => ({ value: t, label: t }));
const WHEN_OPTIONS = (Object.keys(WHEN_LABEL) as FbWhen[]).map((w) => ({ value: w, label: WHEN_LABEL[w] }));

const sectionTitle = "mb-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted";

/** "Package for Facebook": edit the branded post on the left, see it in the feed on the right, hand it to Grok. */
export function PackageDrawer({ seed: seedProp, onClose, onSaved }: { seed: ListingSeed; onClose: () => void; onSaved?: (d: FbDeal) => void }) {
  const [seed] = useState(seedProp);
  const [deal, setDeal] = useState<FbDeal | null>(null);
  const [kit, setKit] = useState<PermissionKit | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [buyer, setBuyer] = useState(false);
  const [photoUrl, setPhotoUrl] = useState("");
  const [note, setNote] = useState("");
  const [writing, setWriting] = useState(false);
  const [writeError, setWriteError] = useState("");
  const [busy, start] = useTransition();

  useEffect(() => {
    let live = true;
    openFbPackage(seed).then(
      (r) => live && (setDeal(r.deal), setSaved(r.saved), setKit(r.kit)),
      () => live && setError("Couldn't load this listing. Try again."),
    );
    return () => {
      live = false;
    };
  }, [seed]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !buyer && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose, buyer]);

  const set = (patch: Partial<FbDeal>) => setDeal((d) => (d ? { ...d, ...patch } : d));
  const flash = (t: string) => {
    setNote(t);
    setTimeout(() => setNote(""), 2400);
  };
  const [asking, setAsking] = useState(false);
  const save = (queue: boolean, override = false) =>
    deal &&
    start(async () => {
      try {
        const next = await saveFbPackage(deal, queue, override);
        setAsking(false);
        setDeal(next);
        setSaved(true);
        onSaved?.(next);
        if (queue) onClose();
        else flash("Saved");
      } catch (e) {
        setAsking(false);
        flash(e instanceof Error && e.message ? e.message : "Couldn't save. Try again.");
      }
    });

  return createPortal(
    <div className="fixed inset-0 z-[60]">
      <div className="absolute inset-0 bg-ink/30 backdrop-blur-[2px]" onClick={onClose} />
      <aside role="dialog" aria-label="Package for Facebook" className="absolute inset-y-0 right-0 flex w-[min(1080px,100vw)] flex-col bg-canvas shadow-[0_24px_60px_-16px_rgba(17,17,16,0.3)] animate-[hl-fade_.18s_ease]">
        <header className="flex items-center gap-3 border-b border-line bg-white px-5 py-3.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#1877f2] text-white">
            <FacebookGlyph />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold text-ink">Package for Facebook</h2>
              {deal && saved && <span className={pill(deal.status === "posted" ? "green" : deal.status === "queued" ? "navy" : "gray")}>{STATUS_LABEL[deal.status]}</span>}
            </div>
            <p className="truncate text-xs text-muted">
              {seed.address}, {seed.city} · MLS {seed.mlsNumber} · Steven Culebro branding, Grok posts it
            </p>
          </div>
          <button type="button" className={iconBtn} onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </header>

        {!deal ? (
          <div className="grid flex-1 place-items-center text-sm text-muted">{error || "Loading the listing and its photos…"}</div>
        ) : (
          <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[360px_1fr]">
            <div className="min-h-0 space-y-6 overflow-y-auto border-r border-line bg-white px-5 py-5">
              <section>
                <div className={sectionTitle}>1 · Listing agent&apos;s okay</div>
                <AgentPermission
                  deal={deal}
                  kit={kit}
                  onDeal={(d) => {
                    setDeal((cur) => (cur ? { ...cur, status: d.status, permission: d.permission, id: d.id } : d));
                    setSaved(true);
                    onSaved?.(d);
                  }}
                />
              </section>

              <div className="border-t border-line pt-5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">2 · The post</div>

              <section>
                <div className={sectionTitle}>Look</div>
                <div className={`${seg} w-full`}>
                  {(["night", "light"] as const).map((s) => (
                    <button key={s} type="button" className={`${segItem(deal.style === s)} flex-1`} onClick={() => set({ style: s })}>
                      {s === "night" ? "Night" : "Light"}
                    </button>
                  ))}
                </div>
              </section>

              <section className="space-y-3">
                <div className={sectionTitle}>Graphic</div>
                <div>
                  <span className={fieldLabel}>Tag</span>
                  <Menu title="Tag" label={deal.tag} options={TAG_OPTIONS} value={[deal.tag]} onChange={([t]) => t && set({ tag: t })} className="w-full" />
                </div>
                <label className="block">
                  <span className={fieldLabel}>Headline</span>
                  <input className={field} value={deal.headline} maxLength={90} onChange={(e) => set({ headline: e.target.value })} />
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <NumField label="Price" value={deal.price} onChange={(price) => set({ price })} prefix="$" />
                  <NumField label="ARV" value={deal.arv} onChange={(arv) => set({ arv })} prefix="$" />
                  <NumField label="Beds" value={deal.beds} onChange={(beds) => set({ beds })} />
                  <NumField label="Baths" value={deal.baths} onChange={(baths) => set({ baths })} />
                  <NumField label="Sq ft" value={deal.sqft} onChange={(sqft) => set({ sqft })} />
                  <label className="block">
                    <span className={fieldLabel}>Area shown</span>
                    <input className={field} value={deal.area} maxLength={80} onChange={(e) => set({ area: e.target.value })} title="Shown instead of the street address" />
                  </label>
                </div>
                <Toggle on={deal.hideAddress} onChange={(hideAddress) => set({ hideAddress })} label="Hide the street address" hint="Buyers reach out to get it. That's the lead." />
              </section>

              <section>
                <div className={sectionTitle}>Cover photo</div>
                {deal.photos.length ? (
                  <div className="grid grid-cols-4 gap-1.5">
                    {deal.photos.map((p) => (
                      <button key={p} type="button" onClick={() => set({ cover: p })} aria-label="Use this photo" aria-pressed={deal.cover === p} className={`overflow-hidden rounded-lg ring-2 ring-offset-1 transition ${deal.cover === p ? "ring-navy" : "ring-transparent hover:ring-line"}`}>
                        <img src={p} alt="" className="aspect-square w-full object-cover" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="mb-2 text-xs text-muted">The MLS feed didn&apos;t return photos for this listing. Paste a photo link below.</p>
                )}
                <div className="mt-2 flex gap-2">
                  <input className={field} placeholder="https://… photo link" value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} />
                  <button
                    type="button"
                    className={btnSecondary}
                    disabled={!/^https:\/\/\S+$/.test(photoUrl)}
                    onClick={() => {
                      set({ photos: [...deal.photos, photoUrl], cover: photoUrl });
                      setPhotoUrl("");
                    }}
                  >
                    Add
                  </button>
                </div>
              </section>

              <section>
                <div className="mb-2.5 flex items-center justify-between">
                  <span className={sectionTitle.replace("mb-2.5 ", "")}>Caption</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 text-xs font-medium text-navy hover:underline disabled:opacity-50"
                      disabled={writing}
                      onClick={async () => {
                        setWriting(true);
                        setWriteError("");
                        const r = await grokCaption(deal).catch(() => ({ error: "Grok didn't answer." }) as { text?: string; error?: string });
                        setWriting(false);
                        if (r.text) set({ caption: postCaption({ ...deal, caption: r.text }) });
                        else setWriteError(r.error ?? "Grok didn't answer.");
                      }}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5" aria-hidden>
                        <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" strokeLinecap="round" />
                      </svg>
                      {writing ? "Grok is writing…" : "Write with Grok"}
                    </button>
                    <button type="button" className="text-xs font-medium text-muted hover:text-ink hover:underline" onClick={() => set({ caption: postCaption({ ...deal, caption: defaultCaption(deal) }) })}>
                      Reset
                    </button>
                  </div>
                </div>
                {writeError && <p className="mb-2 text-xs text-red-700">{writeError}</p>}
                <textarea className={`${field} h-auto min-h-[200px] py-2 leading-relaxed`} value={deal.caption} maxLength={2000} onChange={(e) => set({ caption: e.target.value })} />
                <div className="mt-3 rounded-lg border border-line bg-canvas/60 p-3">
                  <div className="mb-2 flex items-baseline justify-between gap-2">
                    <span className="text-xs font-medium text-ink">Listing courtesy</span>
                    <span className="text-[11px] text-muted">Added to every post</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      className={field}
                      placeholder="Listing agent"
                      aria-label="Listing agent"
                      value={deal.listingAgent?.name ?? ""}
                      maxLength={80}
                      onChange={(e) => set({ listingAgent: { name: e.target.value, office: deal.listingAgent?.office ?? "" } })}
                    />
                    <input
                      className={field}
                      placeholder="Brokerage"
                      aria-label="Brokerage"
                      value={deal.listingAgent?.office ?? ""}
                      maxLength={80}
                      onChange={(e) => set({ listingAgent: { name: deal.listingAgent?.name ?? "", office: e.target.value } })}
                    />
                  </div>
                  <p className={`mt-2 text-xs ${courtesyLine(deal) && deal.listingAgent?.office.trim() ? "text-muted" : "text-amber-700"}`}>
                    {courtesyLine(deal) ? (deal.listingAgent?.office.trim() ? courtesyLine(deal) : `${courtesyLine(deal)}: add the brokerage.`) : "The MLS didn't name the listing agent: add them before posting."}
                  </p>
                </div>
              </section>

              <section className="space-y-2.5">
                <div className={sectionTitle}>Where Grok posts it</div>
                <Toggle on={deal.where.page} onChange={(page) => set({ where: { ...deal.where, page } })} label="Steven Culebro page" />
                <Toggle on={deal.where.groups} onChange={(groups) => set({ where: { ...deal.where, groups } })} label="Phoenix investor groups" />
                <Toggle on={deal.where.marketplace} onChange={(marketplace) => set({ where: { ...deal.where, marketplace } })} label="Marketplace" />
                <div className="pt-1">
                  <span className={fieldLabel}>When</span>
                  <Menu title="When" icon="clock" label={WHEN_LABEL[deal.when]} options={WHEN_OPTIONS} value={[deal.when]} onChange={([w]) => w && set({ when: w as FbWhen })} className="w-full" />
                </div>
              </section>
            </div>

            <div className="min-h-0 overflow-y-auto px-6 py-6">
              <div className="flex flex-wrap items-start gap-6">
                <div>
                  <div className={sectionTitle}>Facebook preview</div>
                  <FbPost post={{ ...deal, caption: postCaption(deal) }} width={380} className="rounded-xl border border-line shadow-[0_1px_2px_rgba(17,17,16,0.04)]" />
                </div>
                <div className="w-full max-w-[260px] space-y-3 pt-7">
                  <Note title="Agent first, then Grok">Text the listing agent from a Telnyx number. When they reply yes, Highlander reads it and the deal is ready for Grok. You can also mark their answer yourself.</Note>
                  <Note title="Grok picks it up">Queued deals show up in Grok through the Highlander connector. Grok logs each post and every buyer who comments or messages; texts to (480) 919-2344 come in on their own. Everything lands in Deals → Inquiries.</Note>
                  <Note title="Groups">Facebook doesn&apos;t let apps post in groups. Each deal has a Post to groups checklist: copy, download, post, tick it off.</Note>
                </div>
              </div>
            </div>
          </div>
        )}

        <footer className="flex items-center gap-2 border-t border-line bg-white px-5 py-3">
          <span className="mr-auto text-sm text-muted" aria-live="polite">
            {note || (deal && !cleared(deal.status) ? (deal.status === "declined" ? "The agent said no. Send to Grok asks before overriding." : "No yes from the agent yet. Send to Grok asks before overriding.") : "")}
          </span>
          {deal && (
            <>
              <button type="button" className={btnSecondary} onClick={() => setBuyer(true)}>
                View as buyer
              </button>
              <button
                type="button"
                className={btnSecondary}
                onClick={() => {
                  navigator.clipboard?.writeText(postCaption(deal)).catch(() => {});
                  flash("Caption copied");
                }}
              >
                Copy caption
              </button>
              {saved && (
                <a className={btnSecondary} href={`/api/fb-deals/graphic?id=${encodeURIComponent(deal.id)}&download=1`}>
                  Download graphic
                </a>
              )}
              <button type="button" className={btnSecondary} disabled={busy} onClick={() => save(false)}>
                Save
              </button>
              <button
                type="button"
                className={btnPrimary}
                title={!deal.where.page && !deal.where.groups && !deal.where.marketplace ? "Pick where Grok posts it" : undefined}
                disabled={busy || (!deal.where.page && !deal.where.groups && !deal.where.marketplace)}
                onClick={() => (cleared(deal.status) ? save(true) : setAsking(true))}
              >
                <FacebookGlyph className="h-3.5 w-3.5" />
                {deal.status === "posted" ? "Save changes" : deal.status === "queued" ? "Update Grok queue" : "Send to Grok"}
              </button>
            </>
          )}
        </footer>
      </aside>
      {buyer && deal && <BuyerView post={deal} onClose={() => setBuyer(false)} />}
      {asking && deal && <OverrideCard deal={deal} busy={busy} onCancel={() => setAsking(false)} onOverride={() => save(true, true)} />}
    </div>,
    (document.querySelector(".hl-admin") as HTMLElement | null) ?? document.body,
  );
}

function NumField({ label, value, onChange, prefix }: { label: string; value: number | null; onChange: (v: number | null) => void; prefix?: string }) {
  return (
    <label className="block">
      <span className={fieldLabel}>{label}</span>
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">{prefix}</span>}
        <input
          className={`${field} tabular-nums ${prefix ? "pl-6" : ""}`}
          inputMode="decimal"
          value={value == null ? "" : value.toLocaleString("en-US")}
          onChange={(e) => {
            const raw = e.target.value.replace(/[^0-9.]/g, "");
            onChange(raw === "" ? null : Number(raw));
          }}
        />
      </div>
    </label>
  );
}

function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-start gap-3 rounded-lg text-left">
      <span className={`mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${on ? "bg-navy" : "bg-ink/15"}`}>
        <span className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${on ? "translate-x-4" : ""}`} />
      </span>
      <span className="min-w-0">
        <span className="block text-sm text-ink">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
    </button>
  );
}

function Note({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-white p-3.5">
      <div className="mb-1 text-[13px] font-semibold text-ink">{title}</div>
      <p className="text-xs leading-relaxed text-muted">{children}</p>
    </div>
  );
}
