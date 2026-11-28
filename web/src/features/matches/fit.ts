import type { MatchView } from "./queries";

/**
 * Fit, as the design counts it: the required items whose verdict is met, out of every required item. Partly met is not
 * counted as met, and a preferred item never counts. Derived from the stored evidence; the API has no count field.
 */
export function fitOf(match: Pick<MatchView, "evidence">): { met: number; total: number } {
  const required = match.evidence.filter((item) => item.requirement.importance === "required");
  return { met: required.filter((item) => item.verdict === "met").length, total: required.length };
}

/** The first required item the record has no evidence for yet, for the card's "No evidence" line. */
export function firstNoEvidence(match: Pick<MatchView, "evidence">): string | null {
  return match.evidence.find((item) => item.requirement.importance === "required" && item.verdict === "no_evidence")?.requirement.text ?? null;
}

/** Today's ranking, or by fit (met over total, best first; ties keep the ranking). Nothing is dropped or re-scored. */
export function sortMatches(matches: MatchView[], by: "rank" | "fit"): MatchView[] {
  const byRank = [...matches].sort((a, b) => a.rank_position - b.rank_position);
  if (by === "rank") return byRank;
  const ratio = (match: MatchView) => {
    const { met, total } = fitOf(match);
    return total === 0 ? -1 : met / total;
  };
  return byRank.sort((a, b) => ratio(b) - ratio(a) || a.rank_position - b.rank_position);
}

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

/** "five" for 5, as the heading writes small counts; larger ones stay as digits. */
export const countWord = (n: number) => WORDS[n] ?? String(n);
