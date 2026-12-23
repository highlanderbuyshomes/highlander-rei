import { card, cardTitle, pill } from "../_ui/look";

export default function GhlPanel({ configured }: { configured: boolean }) {
  return (
    <div className={`${card} p-5 sm:p-6`}>
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 className={cardTitle}>GoHighLevel</h2>
        <span className={pill(configured ? "green" : "amber")}>{configured ? "Connected" : "Not connected"}</span>
      </div>
      <p className="mb-4 text-sm text-muted">
        Powers the &ldquo;Push to GHL&rdquo; button on Offers — sends each property and its owner to GHL as a contact tagged <code>acquisition-lead</code>.
      </p>
      {configured ? (
        <p className="text-xs leading-relaxed text-muted">
          Uses <code>GHL_WEBHOOK_URL</code> set as an environment variable — not entered here.
        </p>
      ) : (
        <div className="rounded-lg border border-amber-500/25 bg-amber-500/[0.07] px-3.5 py-3 text-xs leading-relaxed text-amber-800">
          Not configured yet. In GHL, create a workflow with an <strong>Inbound Webhook</strong> trigger, copy its URL, and add it as <code>GHL_WEBHOOK_URL</code> in Vercel environment variables, then redeploy. Until then, Push to GHL will fail.
        </div>
      )}
    </div>
  );
}
