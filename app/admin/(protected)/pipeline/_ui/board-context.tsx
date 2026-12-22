"use client";

import { createContext, useContext, type ReactNode } from "react";
import { boardOf, type Board, type BoardKey } from "@/lib/hub/boards";

const BoardContext = createContext<BoardKey>("buyers");

/**
 * Which Pipeline board (Sellers, Buyers, Agent Outreach, Investors) the views below draw. Copied from the
 * THC admin's src/app/admin/buyers/board-context.tsx; without a provider it's Buyers.
 */
export function BoardProvider({ board, children }: { board: BoardKey; children: ReactNode }) {
  return <BoardContext.Provider value={board}>{children}</BoardContext.Provider>;
}

export function useBoard(): Board {
  return boardOf(useContext(BoardContext));
}
