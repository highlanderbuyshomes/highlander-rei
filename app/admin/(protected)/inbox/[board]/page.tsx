import { AllInboxPage, InboxPage, boardMetadata, type BoardPageProps } from "../../pipeline/_ui/board-pages";

export const generateMetadata = boardMetadata("inbox");

/** One board's Inbox page (Sellers, Buyers, Agent Outreach, Investors), or `all`: every board in one list (phones). */
export default async function InboxBoardPage(props: BoardPageProps) {
  if ((await props.params).board === "all") return AllInboxPage(props);
  return InboxPage(props);
}
