import type { Board, BoardCard, BoardColumn } from "./queries";

export type Stage = BoardColumn["stage"];

/** The order the design draws the columns: what needs the person first, then the stages in the order a campaign moves. */
export const STAGE_ORDER: Stage[] = ["needs_you", "researching", "applied", "talking", "interview", "offer", "closed"];

/** The board's columns in the design's order; a stage the API did not send is left out. */
export function orderedColumns(board: Board): BoardColumn[] {
  const byStage = new Map(board.columns.map((column) => [column.stage, column] as const));
  return STAGE_ORDER.flatMap((stage) => {
    const column = byStage.get(stage);
    return column === undefined ? [] : [column];
  });
}

/** A card waits for the person when an approval is pending on it and it is neither still researching nor closed. */
export function needsYou(card: BoardCard, stage: Stage): boolean {
  return card.pending_approvals > 0 && stage !== "researching" && stage !== "closed";
}

export type BoardSummary = { open: number; waiting: number; companies: string[] };

/** The counts the stat tiles show, all from the board the page loaded: open campaigns, those waiting, and their companies. */
export function summarize(board: Board): BoardSummary {
  const open = board.columns.filter((column) => column.stage !== "closed").flatMap((column) => column.campaigns.map((card) => ({ card, stage: column.stage })));
  const companies: string[] = [];
  for (const { card } of open) {
    const name = card.company_name.trim();
    if (name !== "" && !companies.includes(name)) companies.push(name);
  }
  companies.sort((a, b) => a.localeCompare(b));
  return { open: open.length, waiting: open.filter(({ card, stage }) => needsYou(card, stage)).length, companies };
}

/** "Airbnb, Chime, Databricks" and, past three names, "and N more". */
export function companyLine(companies: string[]): string {
  if (companies.length <= 3) return companies.join(", ");
  return `${companies.slice(0, 3).join(", ")} and ${companies.length - 3} more`;
}

/** The company as written, or the honest fallback when the posting named none. */
export function companyName(name: string): string {
  return name.trim() === "" ? "Company not stated" : name;
}
