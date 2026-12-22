// The THC E-Sign page's look (src/app/admin/sign/sign-admin.tsx): card / button / input classes, Avatar,
// status chips and numbered steps. Plain components, no hooks, so server and client screens both use them.
import { Ban, CircleCheck, Clock, Pencil, Send, type LucideIcon } from "lucide-react";
import { initials } from "@/lib/hub/format";
import { esignStatus, type ESignStatus } from "@/lib/esign-status";

export const card = "rounded-2xl border border-line/80 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.05)]";
export const iconBtn =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-canvas hover:text-navy active:scale-95 disabled:opacity-40";
export const input =
  "h-10 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none transition placeholder:text-muted/60 focus:border-navy/50 focus:ring-4 focus:ring-navy/10";
export const label = "text-xs font-medium text-muted";
export const linkBtn = "inline-flex items-center gap-1.5 text-sm font-medium text-navy transition hover:text-navy-deep";
export const primaryBtn =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-navy px-4 text-sm font-semibold text-white transition hover:bg-navy-deep active:scale-[0.98] disabled:cursor-default disabled:bg-line disabled:text-muted";
export const secondaryBtn =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-medium text-ink transition hover:border-navy/30 hover:text-navy active:scale-[0.98] disabled:cursor-default disabled:opacity-50";
export const smallBtn =
  "inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition active:scale-95 disabled:cursor-default disabled:opacity-40";
export const dangerBtn =
  "inline-flex h-9 items-center gap-1.5 rounded-lg bg-red-50 px-3 text-sm font-medium text-red-600 transition hover:bg-red-100 active:scale-95";

export const TYPE_LABELS: Record<string, string> = {
  cash_offer: "Cash Offer",
  flex_equity: "Flex Equity Program",
  listing: "Listing Agreement",
  aif_novation: "AIF / Novation Agreement",
};

export function Avatar({ name, tone = "bg-navy/[0.06] text-navy" }: { name: string; tone?: string }) {
  return (
    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tracking-wide ${tone}`}>
      {initials(name) || "?"}
    </span>
  );
}

type Look = { label: string; Ico: LucideIcon; tone: string; avatar: string };

/** Chips for one signer: signed, cancelled (agreement voided), link emailed, or not sent yet. */
export const SIGNER_STATUS: Record<"signed" | "cancelled" | "sent" | "draft", Look> = {
  signed: { label: "Signed", Ico: CircleCheck, tone: "bg-emerald-50 text-emerald-700", avatar: "bg-emerald-50 text-emerald-700" },
  cancelled: { label: "Cancelled", Ico: Ban, tone: "bg-canvas text-muted", avatar: "bg-canvas text-muted" },
  sent: { label: "Sent", Ico: Send, tone: "bg-sky-50 text-sky-700", avatar: "bg-navy/[0.06] text-navy" },
  draft: { label: "Not sent", Ico: Pencil, tone: "bg-canvas text-muted", avatar: "bg-canvas text-muted" },
};

export const signerStatusOf = (s: { signedAt: Date | null; emailedAt: Date | null }, voided = false) =>
  s.signedAt ? "signed" : voided ? "cancelled" : s.emailedAt ? "sent" : "draft";

/** Chips for a whole agreement: Waiting (draft or sent), Signed, Cancelled. */
const DOC_STATUS: Record<ESignStatus, Look> = {
  waiting: { label: "Waiting", Ico: Clock, tone: "bg-amber-50 text-amber-700", avatar: "bg-navy/[0.06] text-navy" },
  signed: { label: "Signed", Ico: CircleCheck, tone: "bg-emerald-50 text-emerald-700", avatar: "bg-emerald-50 text-emerald-600" },
  cancelled: { label: "Cancelled", Ico: Ban, tone: "bg-canvas text-muted", avatar: "bg-canvas text-muted" },
};

export function docLook(status: string): Look {
  if (status === "draft") return { ...DOC_STATUS.waiting, label: "Draft", Ico: Pencil, tone: "bg-canvas text-ink/70" };
  return DOC_STATUS[esignStatus({ status })];
}

export function Chip({ look }: { look: Look }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${look.tone}`}>
      <look.Ico className="h-3 w-3" strokeWidth={2.25} />
      {look.label}
    </span>
  );
}

/** A numbered step heading inside a form card. */
export function Step({ n, title, aside }: { n: number; title: string; aside?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-navy text-[11px] font-semibold text-white">{n}</span>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {aside && <div className="ml-auto flex items-center gap-2">{aside}</div>}
    </div>
  );
}

/** Label + input, as THC's Field. Uncontrolled so it works inside server-rendered forms. */
export function Field({
  label: text,
  hint,
  className = "",
  ...rest
}: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className={`flex items-baseline gap-1.5 ${label}`}>
        {text}
        {hint && <span className="font-normal text-muted/70">· {hint}</span>}
      </span>
      <input {...rest} className={`${input} mt-1`} />
    </label>
  );
}

export function Area({ label: text, ...rest }: { label: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <label className="block min-w-0">
      <span className={label}>{text}</span>
      <textarea {...rest} className={`${input} mt-1 h-auto resize-y py-2 leading-relaxed`} />
    </label>
  );
}

export const shortDate = (d: Date) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
