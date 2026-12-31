"use client";

import { useEffect, useState, useTransition } from "react";
import { homeOptIn } from "./actions";

/**
 * Before the first heart or "Not for me": name, mobile and email. The buyer is recognized by their phone or
 * email; anyone they shared the link with gets their own list. Remembered on this phone after that.
 */
export default function OptInSheet({ token, agentFirst, onDone, onClose }: { token: string; agentFirst: string; onDone: (r: { saved: string[]; passed: string[] }) => void; onClose: () => void }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    start(async () => {
      const r = await homeOptIn(token, { name, phone, email });
      if ("error" in r) return setError(r.error);
      onDone(r);
    });
  };

  const input = "h-12 w-full border border-[#1a1a1a]/15 bg-white px-3.5 text-[16px] text-[#1a1a1a] outline-none transition placeholder:text-[#1a1a1a]/35 focus:border-[#1a1a1a]/60";
  const label = "mb-1.5 block text-[11px] uppercase tracking-[0.14em] text-[#1a1a1a]/55";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0a0e1a]/45 sm:items-center sm:p-6" onClick={onClose} role="presentation">
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="optin-title"
        className="w-full max-w-md bg-[#fafaf8] px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 shadow-[0_-20px_60px_-20px_rgba(10,14,26,0.5)] sm:pb-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.18em] text-[#4bb9d4]">—— Save your favorites</div>
            <h2 id="optin-title" className="mt-2 [font-family:var(--font-sc-serif)] text-[34px] font-normal leading-[1.05]">
              Keep track of <em className="font-light">the ones you love.</em>
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 -mt-1 grid h-10 w-10 shrink-0 place-items-center text-[#1a1a1a]/50 hover:text-[#1a1a1a]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <p className="mt-3 text-[15px] leading-relaxed text-[#1a1a1a]/70">Add your info once so your hearts and passes are saved to you, and {agentFirst} knows which homes to line up.</p>

        <div className="mt-5 space-y-3.5">
          <label className="block">
            <span className={label}>Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required className={input} placeholder="First and last name" />
          </label>
          <label className="block">
            <span className={label}>Mobile phone</span>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" required className={input} placeholder="(602) 555-0100" />
          </label>
          <label className="block">
            <span className={label}>Email</span>
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" inputMode="email" autoComplete="email" required className={input} placeholder="you@example.com" />
          </label>
        </div>

        {error && <p className="mt-3 text-[14px] text-[#b42318]">{error}</p>}

        <button type="submit" disabled={pending} className="mt-5 h-12 w-full bg-[#1a1a1a] text-[12px] uppercase tracking-[0.18em] text-white transition active:scale-[0.99] disabled:opacity-60">
          {pending ? "Saving…" : "Continue"}
        </button>
        <p className="mt-3 text-[11px] leading-relaxed text-[#1a1a1a]/50">
          By continuing, you agree that {agentFirst} may call, text or email you about homes. Message and data rates may apply. Reply STOP to opt out of texts anytime.
        </p>
      </form>
    </div>
  );
}
