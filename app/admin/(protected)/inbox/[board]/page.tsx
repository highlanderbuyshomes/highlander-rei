import { InboxPage, boardMetadata, type BoardPageProps } from "../../pipeline/_ui/board-pages";

export const generateMetadata = boardMetadata("inbox");

/** One board's Inbox page (Sellers, Buyers, Agent Outreach, Investors). */
export default function InboxBoardPage(props: BoardPageProps) {
  return InboxPage(props);
}
