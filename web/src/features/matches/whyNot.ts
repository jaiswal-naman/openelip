import type { ChartTone } from "@/components/charts/tones";
import type { DecisionCounts, DecisionView, ReasonCode } from "./queries";

/** The two outcomes that mean "screened out": the role was scored and held back, or the person's constraints removed it. */
export const SCREENED = ["withheld", "filtered"] as const;

/**
 * The order the groups are listed in: the design's four first (required not met, weak fit, below today's five, not scored),
 * then every other reason that can hold a role back. A reason not named here still gets a group, after these (DECISIONS 5:
 * every reason that occurs, never a fixed set).
 */
const ORDER: ReasonCode[] = [
  "required_not_met",
  "weak_fit",
  "below_daily_cap",
  "not_scored",
  "hard_constraint",
  "citation_unresolved",
  "injection_suspected",
  "job_closed",
  "liveness_unverified",
  "already_shown",
  "not_retrieved",
];

/** Each group's colour; tokens, so dark mode turns them silver and muted with no work here. */
const TONES: Partial<Record<ReasonCode, ChartTone>> = {
  required_not_met: "red",
  weak_fit: "accent",
  below_daily_cap: "green",
  not_scored: "grey",
  hard_constraint: "ink",
  citation_unresolved: "amber",
  injection_suspected: "rose",
  job_closed: "violet",
};

export const reasonTone = (reason: ReasonCode): ChartTone => TONES[reason] ?? "teal";

/** The word under the donut's number when one group is chosen ("not met"). */
const SHORT: Partial<Record<ReasonCode, string>> = {
  required_not_met: "not met",
  weak_fit: "weak fit",
  below_daily_cap: "below the five",
  not_scored: "not scored",
  hard_constraint: "filtered",
  citation_unresolved: "withheld",
  injection_suspected: "withheld",
  job_closed: "closed",
};

export const reasonShort = (reason: ReasonCode): string => SHORT[reason] ?? "held back";

const rank = (reason: ReasonCode) => {
  const index = ORDER.indexOf(reason);
  return index === -1 ? ORDER.length : index;
};

export type ReasonGroup = { reason: ReasonCode; count: number };

/**
 * The groups that occur on the day, with how many roles carry each reason. From the counts endpoint when it answered (a
 * count there equals the length of the list with the same filters); otherwise counted from the rows already loaded, which
 * is the same reading. Groups with no role are left out.
 */
export function reasonGroups(counts: DecisionCounts | undefined, rows: DecisionView[] | undefined): ReasonGroup[] {
  const tally = new Map<ReasonCode, number>();
  if (counts !== undefined) {
    for (const item of counts.reasons) {
      if ((SCREENED as readonly string[]).includes(item.outcome)) tally.set(item.reason, (tally.get(item.reason) ?? 0) + item.count);
    }
  } else {
    for (const row of rows ?? []) for (const reason of new Set(row.reason_codes)) tally.set(reason, (tally.get(reason) ?? 0) + 1);
  }
  return [...tally.entries()]
    .filter(([, count]) => count > 0)
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => rank(a.reason) - rank(b.reason));
}

/** How many roles were screened out: decisions, not reasons, so a role with two reasons is counted once. */
export function screenedTotal(counts: DecisionCounts | undefined, rows: DecisionView[] | undefined): number | undefined {
  if (counts !== undefined) return counts.outcomes.withheld + counts.outcomes.filtered;
  return rows?.length;
}

/** The group a row is listed under when every group is shown: the first of its reasons in the list's order. */
export function mainReason(row: DecisionView): ReasonCode {
  const [first] = [...row.reason_codes].sort((a, b) => rank(a) - rank(b));
  return first ?? "not_scored";
}

/** The rows of one group (a row belongs to every group whose reason it carries, as the API's ?reason= filter reads it), or all. */
export function rowsOf(rows: DecisionView[], reason: ReasonCode | "all"): DecisionView[] {
  const listed = reason === "all" ? rows : rows.filter((row) => row.reason_codes.includes(reason));
  return reason === "all" ? [...listed].sort((a, b) => rank(mainReason(a)) - rank(mainReason(b))) : listed;
}

/** The required item that is not met, for a "Not met:" line; a preferred one only when no required one is listed. */
export function notMet(row: DecisionView): string | null {
  const unmet = row.gaps.filter((gap) => gap.verdict === "not_met");
  return (unmet.find((gap) => gap.importance === "required") ?? unmet[0])?.requirement ?? null;
}

/** The first item the record has no evidence for, required first; else the first gap of any kind. */
export function firstGap(row: DecisionView): string | null {
  const blank = row.gaps.filter((gap) => gap.verdict === "no_evidence");
  return (blank.find((gap) => gap.importance === "required") ?? blank[0] ?? row.gaps[0])?.requirement ?? null;
}

export const noEvidenceCount = (row: DecisionView) => row.gaps.filter((gap) => gap.verdict === "no_evidence").length;

export const PER_PAGE = 8;

/**
 * The page buttons to draw: every page up to seven, otherwise the first, the last and the two beside the current one, with
 * a gap ("…") where pages are skipped.
 */
export function pageButtons(count: number, current: number): (number | "gap")[] {
  if (count <= 7) return Array.from({ length: count }, (_, index) => index);
  const keep = new Set([0, count - 1, current - 1, current, current + 1].filter((page) => page >= 0 && page < count));
  const sorted = [...keep].sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) out.push("gap");
    out.push(page);
  });
  return out;
}
