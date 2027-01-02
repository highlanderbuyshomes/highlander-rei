"use client";

import { createContext, useContext, type ReactNode } from "react";
import { boardOf, type Board, type BoardKey } from "@/lib/hub/boards";
import { callBlocked } from "./dialer-shared";
import { CallChooserHost, useCallPicker } from "./call-chooser";

const BoardContext = createContext<{ board: BoardKey; contactBase: string | null }>({ board: "buyers", contactBase: null });

/**
 * Which Pipeline board (Sellers, Buyers, Agent Outreach, Investors) the views below draw. Copied from the
 * THC admin's src/app/admin/buyers/board-context.tsx; without a provider it's Buyers.
 */
export function BoardProvider({ board, contactBase = null, children }: { board: BoardKey; contactBase?: string | null; children: ReactNode }) {
  return (
    <BoardContext.Provider value={{ board, contactBase }}>
      <CallChooserHost prefer={board}>{children}</CallChooserHost>
    </BoardContext.Provider>
  );
}

/** The same GHL link base as above, on another board: the all-boards Inbox opens each thread on its own board. */
export function BoardOverride({ board, children }: { board: BoardKey; children: ReactNode }) {
  const { contactBase } = useContext(BoardContext);
  return (
    <BoardProvider board={board} contactBase={contactBase}>
      {children}
    </BoardProvider>
  );
}

export function useBoard(): Board {
  return boardOf(useContext(BoardContext).board);
}

/** The GHL contact page for a contact id, or null when GHL isn't connected (the page passes the base URL in). */
export function useGhlContactUrl(): (contactId: string | null) => string | null {
  const base = useContext(BoardContext).contactBase;
  return (id) => (base && id ? base + encodeURIComponent(id) : null);
}

/** Where a Call link goes and in which tab. Spread it onto the <a>. */
export type CallLink = {
  href: string | undefined;
  target?: string;
  "aria-disabled"?: boolean;
  style?: { opacity: number; cursor: string };
  /** With Telnyx connected: asks which number to call from instead of following the link. */
  onClickCapture?: (e: React.MouseEvent) => void;
};

/**
 * Calls go out through LeadConnector (GHL), so they ring from the GHL number with the browser's mic:
 * the link opens the contact in GHL, always in the same "leadconnector" tab, and you press Call there.
 * No GHL contact yet: /admin/dialer/call makes one from the buyer record first. GHL not connected: the
 * device's phone app (tel:).
 */
export function useCallLink(): (to: { phone: string | null | undefined; contactId?: string | null; buyerId?: string; tags?: string[] | null; name?: string }) => CallLink {
  const { board, contactBase } = useContext(BoardContext);
  const pick = useCallPicker();
  return ({ phone, contactId, buyerId, tags, name }) => {
    // Marked do not call / wrong number / disconnected (GHL tags, shared by every board): nothing to dial.
    if (callBlocked({ tags })) return { href: undefined, "aria-disabled": true, style: { opacity: 0.4, cursor: "not-allowed" } };
    const link: CallLink =
      contactBase && contactId
        ? { href: contactBase + encodeURIComponent(contactId), target: "leadconnector" }
        : contactBase && buyerId
          ? { href: `/admin/dialer/call?${new URLSearchParams({ buyer: buyerId, board })}`, target: "leadconnector" }
          : { href: phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : undefined };
    if (!pick || (!link.href && !phone)) return link;
    // Telnyx connected: every Call asks GHL number or Telnyx number (the click's own handlers, e.g. logging, still run).
    return {
      ...link,
      onClickCapture: (e) => {
        e.preventDefault();
        pick({ phone, name, href: link.href, target: link.target });
      },
    };
  };
}
