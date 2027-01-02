"use client";

import { useEffect, useRef, useState } from "react";

/** One text in a thread; out = we sent it. `media` are picture links. */
export type ChatMessage = {
  id: string;
  body: string;
  at: number;
  out: boolean;
  status: "sending" | "delivered" | "failed" | null;
  media: string[];
  /** Set on a text sent from this screen that isn't stored yet. */
  local?: number;
  error?: string;
};

const dayLabel = (t: number, now: number) => {
  const d = new Date(t);
  const diff = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric", year: d.getFullYear() === new Date(now).getFullYear() ? undefined : "numeric" });
};
/** A new timestamp after an hour of quiet, like Messages. */
const GAP = 60 * 60_000;

/** Message text with web links tappable, like Messages. */
function Linked({ text }: { text: string }) {
  return text.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
    i % 2 ? (
      <a key={i} href={part} target="_blank" rel="noreferrer" className="underline">
        {part}
      </a>
    ) : (
      part
    ),
  );
}

/**
 * Texts sent from this screen show at once, then give way to the stored copy when it arrives.
 * `deliver` does the actual send and answers with an error if it failed.
 */
export function useOutbox(stored: ChatMessage[], deliver: (body: string) => Promise<{ error?: string }>) {
  const [sent, setSent] = useState<{ key: number; body: string; at: number; error?: string }[]>([]);
  const messages: ChatMessage[] = [
    ...stored,
    ...sent
      .filter((s) => s.error || !stored.some((m) => m.out && m.body === s.body && m.at >= s.at - 60_000))
      .map((s) => ({ id: `local-${s.key}`, body: s.body, at: s.at, out: true, status: s.error ? ("failed" as const) : ("sending" as const), media: [], local: s.key, error: s.error })),
  ];
  async function run(key: number, body: string) {
    const res = await deliver(body);
    setSent((list) => list.map((s) => (s.key === key ? { ...s, error: res.error } : s)));
  }
  function send(text: string) {
    const body = text.trim();
    if (!body) return;
    const key = Date.now();
    setSent((list) => [...list, { key, body, at: key }]);
    void run(key, body);
  }
  function retry(key: number) {
    const s = sent.find((x) => x.key === key);
    if (!s) return;
    setSent((list) => list.map((x) => (x.key === key ? { ...x, error: undefined, at: Date.now() } : x)));
    void run(key, s.body);
  }
  return { messages, send, retry };
}

/** The scrolling conversation: blue and gray bubbles, timestamps between bursts, delivery receipts. */
export function Bubbles({
  messages,
  now,
  firstNew = -1,
  receipts = true,
  onRetry,
  empty,
  name,
}: {
  messages: ChatMessage[];
  now: number;
  /** Index of the first unread text, for the "New" line. */
  firstNew?: number;
  /** Show "Sent" under the last text when there is no delivery report. */
  receipts?: boolean;
  onRetry?: (key: number) => void;
  empty?: React.ReactNode;
  /** Their name, for the initial beside their texts. */
  name?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  // Newest text in view. Scroll the thread itself: scrollIntoView would also scroll the page on phones.
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);
  // Stay pinned to the newest text when the box shrinks (keyboard opens) or a picture loads.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let atEnd = true;
    const onScroll = () => (atEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 40);
    const ro = new ResizeObserver(() => {
      if (atEnd) el.scrollTop = el.scrollHeight;
    });
    el.addEventListener("scroll", onScroll, { passive: true });
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => {
      el.removeEventListener("scroll", onScroll);
      ro.disconnect();
    };
  }, []);
  const lastOut = messages.findLastIndex((m) => m.out);
  const initial = (name ?? "").trim().charAt(0).toUpperCase() || "?";
  const time = (t: number) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  return (
    <div ref={box} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain bg-canvas px-3 py-4 md:px-6">
      <div className="mx-auto flex max-w-3xl flex-col">
        {!messages.length && empty}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const next = messages[i + 1];
          const day = dayLabel(m.at, now);
          const newDay = !prev || dayLabel(prev.at, now) !== day;
          const groupStart = newDay || prev.out !== m.out || m.at - prev.at > GAP;
          const groupEnd = !next || next.out !== m.out || next.at - m.at > GAP || dayLabel(next.at, now) !== day;
          const failed = m.status === "failed";
          const side = m.out ? "self-end" : "self-start";
          const status = failed
            ? "Not delivered"
            : m.out && i === lastOut && i === messages.length - 1
              ? m.status === "sending"
                ? m.local
                  ? "Sending…"
                  : "Sent"
                : m.status === "delivered"
                  ? "Delivered"
                  : receipts
                    ? "Sent"
                    : ""
              : "";
          return (
            <div key={m.id} className={`flex flex-col ${groupStart ? "mt-3" : "mt-1"}`}>
              {newDay && (
                <div className={`mb-2 flex items-center gap-3 text-[11px] font-medium text-muted ${i ? "mt-4" : ""}`}>
                  <span className="h-px flex-1 bg-line" />
                  {day}
                  <span className="h-px flex-1 bg-line" />
                </div>
              )}
              {i === firstNew && (
                <div className="my-2 flex items-center gap-3 text-[11px] font-semibold text-navy">
                  <span className="h-px flex-1 bg-brand-light" />
                  New
                  <span className="h-px flex-1 bg-brand-light" />
                </div>
              )}
              {m.media.map((src) => (
                <a key={src} href={src} target="_blank" rel="noreferrer" className={`mb-1 max-w-[60%] ${side} ${m.out ? "" : "ml-8"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="Picture" loading="lazy" className="max-h-72 rounded-2xl bg-line object-cover ring-1 ring-line" />
                </a>
              ))}
              {m.body && (
                <div className={`flex max-w-[78%] items-end gap-2 ${side}`}>
                  {!m.out && (
                    <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full bg-line text-[10px] font-semibold text-navy ${groupEnd ? "" : "invisible"}`}>{initial}</span>
                  )}
                  <div
                    title={new Date(m.at).toLocaleString()}
                    className={`whitespace-pre-line rounded-2xl px-3.5 py-2 text-[15px] leading-snug [overflow-wrap:anywhere] ${
                      m.out
                        ? `${failed ? "bg-[#9B3B33]" : "bg-navy"} text-white [&_a]:text-white ${groupEnd ? "rounded-br-md" : ""} ${m.status === "sending" && m.local ? "opacity-70" : ""}`
                        : `bg-white text-ink shadow-[0_1px_2px_rgba(16,24,40,0.05)] ring-1 ring-line ${groupEnd ? "rounded-bl-md" : ""}`
                    }`}
                  >
                    <Linked text={m.body} />
                  </div>
                </div>
              )}
              {groupEnd && (
                <span className={`mt-1 text-[10px] ${side} ${m.out ? "pr-1 text-right" : "pl-8"} ${failed ? "font-medium text-[#9B3B33]" : "text-muted"}`}>
                  {[time(m.at), status].filter(Boolean).join(" · ")}
                  {failed && m.local && onRetry && (
                    <button onClick={() => onRetry(m.local!)} className="ml-1.5 font-semibold underline">
                      Try again
                    </button>
                  )}
                </span>
              )}
              {m.error && <span className="mt-0.5 max-w-[75%] self-end pr-1 text-right text-[10px] text-muted">{m.error}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** The Messages text box. Return sends on a computer; on a phone it's a new line. */
export function Composer({
  placeholder = "Text Message",
  onSend,
  button,
  onDraft,
}: {
  placeholder?: string;
  onSend: (text: string) => void;
  /** Replaces the blue send arrow, e.g. for a source that can't send from here. */
  button?: (draft: string) => React.ReactNode;
  onDraft?: (draft: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  // Grow with the text up to ~6 lines, then scroll. iOS Safari has no field-sizing, so size it here.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 152)}px`;
  }, [draft]);
  const set = (v: string) => {
    setDraft(v);
    onDraft?.(v);
  };
  function submit() {
    if (!draft.trim()) return;
    onSend(draft);
    if (!button) set("");
    box.current?.focus();
  }
  return (
    <div className="flex items-end gap-2 rounded-[22px] border border-line bg-white py-1 pl-4 pr-1 focus-within:border-navy/50 focus-within:ring-2 focus-within:ring-navy/10">
      <textarea
        ref={box}
        value={draft}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
          const phoneKeyboard = window.matchMedia("(pointer: coarse)").matches;
          if (e.metaKey || e.ctrlKey || (!e.shiftKey && !phoneKeyboard)) {
            e.preventDefault();
            submit();
          }
        }}
        rows={1}
        placeholder={placeholder}
        autoCapitalize="sentences"
        autoCorrect="on"
        spellCheck
        enterKeyHint="enter"
        className="min-h-[36px] flex-1 resize-none overflow-y-auto bg-transparent py-2 text-[16px] leading-5 outline-none placeholder:text-muted/70 md:text-[15px]"
      />
      {button ? (
        button(draft)
      ) : (
        <button
          onClick={submit}
          disabled={!draft.trim()}
          title="Send"
          aria-label="Send"
          className="mb-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy text-white transition-colors hover:bg-navy-deep disabled:bg-transparent disabled:text-muted/50"
        >
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 19V5M6 11l6-6 6 6" />
          </svg>
        </button>
      )}
    </div>
  );
}
