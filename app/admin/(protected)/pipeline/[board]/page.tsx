import { PipelinePage, boardMetadata, type BoardPageProps } from "../../pipeline/_ui/board-pages";

export const generateMetadata = boardMetadata("pipeline");

/** One board's Pipeline page (Sellers, Buyers, Agent Outreach, Investors). */
export default function PipelineBoardPage(props: BoardPageProps) {
  return PipelinePage(props);
}
