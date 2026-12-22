"use client";

import { createContext, useContext, type ReactNode } from "react";
import { boardOf, type Board, type BoardKey } from "@/lib/hub/boards";

const BoardContext = createContext<{ board: BoardKey; contactBase: string | null }>({ board: "buyers", contactBase: null });

/**
 * Which Pipeline board (Sellers, Buyers, Agent Outreach, Investors) the views below draw. Copied from the
 * THC admin's src/app/admin/buyers/board-context.tsx; without a provider it's Buyers.
 */
export function BoardProvider({ board, contactBase = null, children }: { board: BoardKey; contactBase?: string | null; children: ReactNode }) {
  return <BoardContext.Provider value={{ board, contactBase }}>{children}</BoardContext.Provider>;
}

export function useBoard(): Board {
  return boardOf(useContext(BoardContext).board);
}

/** The GHL contact page for a contact id, or null when GHL isn't connected (the page passes the base URL in). */
export function useGhlContactUrl(): (contactId: string | null) => string | null {
  const base = useContext(BoardContext).contactBase;
  return (id) => (base && id ? base + encodeURIComponent(id) : null);
}
