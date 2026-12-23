import { ListPage, boardMetadata, type BoardPageProps } from "../../pipeline/_ui/board-pages";

export const generateMetadata = boardMetadata("list");

/** One board's List page (Sellers, Buyers, Agent Outreach, Investors). */
export default function ListBoardPage(props: BoardPageProps) {
  return ListPage(props);
}
