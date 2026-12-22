"use client";

import { useState, useRef } from "react";
import { Check, CircleAlert, CircleCheck, Copy, LoaderCircle, Mail, MailCheck, Search, Send, TriangleAlert, UserPlus, X } from "lucide-react";
import { Avatar, Chip, SIGNER_STATUS, card, iconBtn, input, signerStatusOf, smallBtn } from "../_ui/look";

type Signer = {
  id: string;
  name: string;
  email: string;
  contactId: string | null;
  order: number;
  emailedAt: Date | null;
  signedAt: Date | null;
  token: string;
};

type Contact = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
};

type Props = {
  agreementId: string;
  signers: Signer[];
  contacts: Contact[];
  addSignerAction:  (formData: FormData) => Promise<void>;
  removeSignerAction: (id: string) => Promise<void>;
  updateSignerEmailAction: (id: string, formData: FormData) => Promise<{ ok: boolean; error?: string }>;
  createSignerContactAction: (id: string) => Promise<{ ok: boolean; error?: string }>;
  sendSignerAction: (id: string) => Promise<{ ok: boolean; error?: string; sent?: number }>;
  sendLinksAction: () => Promise<{ ok: boolean; error?: string; sent?: number }>;
  baseUrl: string;
  emailEnabled: boolean;
  readyToSend?: boolean;
  sendBlockedReasons?: string[];
};

export default function SignerSection({
  signers, contacts, addSignerAction, removeSignerAction, updateSignerEmailAction, createSignerContactAction, sendSignerAction, sendLinksAction, baseUrl, emailEnabled, readyToSend = false,
  sendBlockedReasons = [],
}: Props) {
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Contact | null>(null);
  const [customName, setCustomName] = useState("");
  const [customEmail, setCustomEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sendingSignerId, setSendingSignerId] = useState<string | null>(null);
  const [editingSignerId, setEditingSignerId] = useState<string | null>(null);
  const [editEmail, setEditEmail] = useState("");
  const [sendMessage, setSendMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const filtered = search.length > 0
    ? contacts.filter(c =>
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.email.toLowerCase().includes(search.toLowerCase())
      ).slice(0, 6)
    : [];

  function selectContact(c: Contact) {
    setSelected(c);
    setCustomName(c.name);
    setCustomEmail(c.email);
    setSearch("");
  }

  async function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (selected) fd.set("contactId", selected.id);
    setAdding(false);
    setSelected(null);
    setCustomName("");
    setCustomEmail("");
    await addSignerAction(fd);
  }

  async function handleSend() {
    if (!confirm("Email signing links to all unsent signers and mark agreement as Pending?")) return;
    setSending(true);
    setSendMessage(null);
    try {
      const result = await sendLinksAction();
      setSendMessage(result.ok
        ? { type: "success", text: `${result.sent ?? 0} signing link${result.sent === 1 ? "" : "s"} sent.` }
        : { type: "error", text: result.error ?? "Signing links could not be sent." });
    } catch {
      setSendMessage({ type: "error", text: "Signing links could not be sent. Please try again." });
    } finally {
      setSending(false);
    }
  }

  async function handleSignerSend(signer: Signer) {
    const verb = signer.emailedAt ? "Resend" : "Send";
    if (!confirm(`${verb} the signing link to ${signer.email}?`)) return;
    setSendingSignerId(signer.id);
    setSendMessage(null);
    try {
      const result = await sendSignerAction(signer.id);
      setSendMessage(result.ok
        ? { type: "success", text: `Signing link ${signer.emailedAt ? "resent" : "sent"} to ${signer.email}.` }
        : { type: "error", text: result.error ?? "Signing link could not be sent." });
    } catch {
      setSendMessage({ type: "error", text: "Signing link could not be sent. Please try again." });
    } finally {
      setSendingSignerId(null);
    }
  }

  async function handleEmailUpdate(e: React.FormEvent<HTMLFormElement>, signerId: string) {
    e.preventDefault();
    const result = await updateSignerEmailAction(signerId, new FormData(e.currentTarget));
    if (!result.ok) {
      setSendMessage({ type: "error", text: result.error ?? "Recipient email could not be updated." });
      return;
    }
    setEditingSignerId(null);
    setSendMessage({ type: "success", text: "Recipient email updated. The signer is ready to receive a new link." });
  }

  async function handleCreateContact(signer: Signer) {
    const result = await createSignerContactAction(signer.id);
    setSendMessage(result.ok
      ? { type: "success", text: `${signer.name} was added to Contacts.` }
      : { type: "error", text: result.error ?? "Contact could not be created." });
  }

  async function copy(text: string, id: string) {
    await navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  }

  const allSigned = signers.length > 0 && signers.every(s => s.signedAt);
  const anyUnsigned = signers.some(s => !s.signedAt);
  const anyPreviouslySent = signers.some(s => s.emailedAt && !s.signedAt);

  const sendDisabled = sending || !emailEnabled || sendBlockedReasons.length > 0;
  const sendTitle = sendBlockedReasons[0] ?? (!emailEnabled ? "Configure RESEND_API_KEY to enable email delivery" : undefined);

  return (
    <section className={`${card} min-w-0`}>
      {readyToSend && (
        <div className="m-3 flex flex-col gap-3 rounded-xl bg-gold-soft px-4 py-3.5 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-ink">Ready for your review</div>
            <p className="mt-0.5 text-xs leading-relaxed text-ink/70">
              {emailEnabled
                ? "Review the populated PDF and signer emails, then send the signing links."
                : "Review the populated PDF and signer emails. Email delivery must be configured before sending."}
            </p>
          </div>
          <button
            onClick={handleSend}
            disabled={sendDisabled || signers.length === 0}
            title={sendTitle}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-gold px-4 text-sm font-semibold text-white transition hover:brightness-95 active:scale-95 disabled:cursor-default disabled:bg-line disabled:text-muted"
          >
            {sending ? <LoaderCircle className="h-4 w-4 animate-spin" strokeWidth={2} /> : <Send className="h-4 w-4" strokeWidth={1.75} />}
            {sending ? "Sending…" : anyPreviouslySent ? "Resend for signature" : "Send for signature"}
          </button>
        </div>
      )}

      <div className="flex items-center gap-3 px-4 pt-4 pb-3 sm:px-5">
        <h2 className="text-sm font-semibold text-ink">Signers</h2>
        <span className="text-sm text-muted tabular-nums">{signers.length > 0 ? signers.length : ""}</span>
        <div className="ml-auto flex items-center gap-1">
          {signers.length > 0 && anyUnsigned && !allSigned && (
            <button onClick={handleSend} disabled={sendDisabled} title={sendTitle} className={`${smallBtn} text-navy hover:bg-canvas`}>
              {sending ? <LoaderCircle className="h-4 w-4 animate-spin" strokeWidth={2} /> : <Mail className="h-4 w-4" strokeWidth={1.75} />}
              <span className="max-sm:hidden">{sending ? "Sending…" : anyPreviouslySent ? "Resend links" : "Send links"}</span>
            </button>
          )}
          {!adding && (
            <button onClick={() => setAdding(true)} className={`${smallBtn} text-navy hover:bg-canvas`}>
              <UserPlus className="h-4 w-4" strokeWidth={1.75} />
              <span className="max-sm:hidden">Add signer</span>
            </button>
          )}
        </div>
      </div>

      {/* Signer list */}
      {signers.length === 0 && !adding && (
        <div className="border-t border-line/60 px-4 py-8 text-center text-sm text-muted sm:px-5">
          No signers added yet. Add signers from your contact bank.
        </div>
      )}

      {signers.length > 0 && (
        <ul className="divide-y divide-line/60 border-t border-line/60">
          {signers.map((s) => {
            const signingUrl = `${baseUrl}/sign/${s.token}`;
            const removeWithId = removeSignerAction.bind(null, s.id);
            const st = SIGNER_STATUS[signerStatusOf(s)];
            const CopyIco = copied === s.id ? Check : Copy;
            return (
              <li key={s.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-3 sm:px-5">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar name={s.name} tone={st.avatar} />
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-sm font-medium text-ink">{s.name}</span>
                      <Chip look={st} />
                    </div>
                    {editingSignerId === s.id ? (
                      <form onSubmit={(event) => handleEmailUpdate(event, s.id)} className="mt-1.5 flex max-w-sm min-w-0 gap-1.5">
                        <input
                          name="email"
                          type="email"
                          required
                          value={editEmail}
                          onChange={(event) => setEditEmail(event.target.value)}
                          className={`${input} h-8 min-w-0 flex-1 text-xs`}
                        />
                        <button type="submit" className={`${smallBtn} bg-navy text-white hover:bg-navy-deep`}>Save</button>
                        <button type="button" onClick={() => setEditingSignerId(null)} className={`${smallBtn} text-muted hover:bg-canvas`}>Cancel</button>
                      </form>
                    ) : (
                      <div className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs">
                        <span className="truncate text-muted">{s.email}</span>
                        {!s.signedAt && (
                          <button type="button" onClick={() => { setEditingSignerId(s.id); setEditEmail(s.email); }} className="font-medium text-navy hover:text-navy-deep">
                            Edit email
                          </button>
                        )}
                        {!s.contactId && (
                          <button type="button" onClick={() => handleCreateContact(s)} className="font-medium text-gold hover:brightness-90">
                            Create contact
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1 pl-11 sm:pl-0">
                  {!s.signedAt && (
                    <button
                      type="button"
                      onClick={() => handleSignerSend(s)}
                      disabled={!emailEnabled || sendBlockedReasons.length > 0 || sendingSignerId === s.id}
                      title={sendBlockedReasons[0] ?? (!emailEnabled ? "Configure email delivery first" : undefined)}
                      className={`${smallBtn} bg-navy text-white hover:bg-navy-deep disabled:bg-line disabled:text-muted disabled:opacity-100`}
                    >
                      {sendingSignerId === s.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" strokeWidth={2} /> : <Send className="h-3.5 w-3.5" strokeWidth={1.75} />}
                      {sendingSignerId === s.id ? "Sending…" : s.emailedAt ? "Resend" : "Send"}
                    </button>
                  )}
                  <button
                    onClick={() => copy(signingUrl, s.id)}
                    title="Copy signing link"
                    aria-label="Copy signing link"
                    className={`${iconBtn} ${copied === s.id ? "!bg-emerald-50 !text-emerald-600" : ""}`}
                  >
                    <CopyIco className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                  {!s.signedAt && (
                    <form action={removeWithId}>
                      <button type="submit" title="Remove signer" aria-label="Remove signer" className={`${iconBtn} hover:!bg-red-50 hover:!text-red-600`}>
                        <X className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Add signer form */}
      {adding && (
        <div className="space-y-2.5 border-t border-line/60 bg-canvas/50 px-4 py-4 sm:px-5">
          <div className="text-xs font-medium text-muted">Add signer</div>

          {/* Contact search */}
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" strokeWidth={1.75} />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setSelected(null); }}
              placeholder="Search contacts by name or email…"
              className={`${input} pl-9`}
            />
            {filtered.length > 0 && (
              <ul className="animate-menu-in absolute top-full right-0 left-0 z-20 mt-1.5 max-h-48 overflow-y-auto rounded-xl border border-line/80 bg-white p-1 shadow-[0_8px_24px_rgba(16,24,40,0.08)]">
                {filtered.map(c => (
                  <li key={c.id}>
                    <button type="button" onClick={() => selectContact(c)} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-canvas">
                      <Avatar name={c.name} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">{c.name}</span>
                        <span className="block truncate text-xs text-muted">{c.email}{c.company ? ` · ${c.company}` : ""}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <form ref={formRef} onSubmit={handleAdd} className="space-y-2.5">
            {selected && (
              <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                <CircleCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                <span className="truncate">Contact: {selected.name} — {selected.email}</span>
              </div>
            )}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input name="name" required value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="Full name *" className={input} />
              <input name="email" type="email" required value={customEmail} onChange={(e) => setCustomEmail(e.target.value)} placeholder="Email *" className={input} />
            </div>
            <div className="flex gap-2">
              <button type="submit" className={`${smallBtn} h-9 bg-navy px-4 text-white hover:bg-navy-deep`}>
                Add
              </button>
              <button type="button" onClick={() => { setAdding(false); setSelected(null); setCustomName(""); setCustomEmail(""); setSearch(""); }} className={`${smallBtn} h-9 text-muted hover:bg-white`}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {(allSigned || sendMessage || sendBlockedReasons.length > 0) && (
        <div className="space-y-2 border-t border-line/60 px-4 py-3 sm:px-5">
          {allSigned && (
            <div className="flex items-center gap-2.5 rounded-xl bg-emerald-50 px-3.5 py-3 text-sm text-emerald-700">
              <CircleCheck className="h-4 w-4 shrink-0" strokeWidth={2} />
              All signers have completed. Agreement is fully executed.
            </div>
          )}

          {sendMessage && (
            <div
              role={sendMessage.type === "error" ? "alert" : "status"}
              className={`flex items-center gap-2.5 rounded-xl px-3.5 py-3 text-sm ${sendMessage.type === "success" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}
            >
              {sendMessage.type === "success" ? <MailCheck className="h-4 w-4 shrink-0" strokeWidth={1.75} /> : <CircleAlert className="h-4 w-4 shrink-0" strokeWidth={1.75} />}
              {sendMessage.text}
            </div>
          )}

          {sendBlockedReasons.length > 0 && (
            <div className="flex items-center gap-2.5 rounded-xl bg-amber-50 px-3.5 py-3 text-sm text-amber-800">
              <TriangleAlert className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              Before sending: {sendBlockedReasons[0]}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
