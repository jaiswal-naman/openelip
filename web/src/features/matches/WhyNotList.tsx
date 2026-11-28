import type { DecisionView, TodayMatches } from "./queries";

// The Why-not view itself is TodayWhyNot (design 03); this file keeps the grouping Home's Screened-out donut and the agent use.

type Reason = DecisionView["reason_codes"][number];

// What a person most wants to know first. A reason not listed here comes after these, in the order the ledger gave it.
const GROUP_ORDER: Reason[] = [
  "hard_constraint",
  "citation_unresolved",
  "injection_suspected",
  "required_not_met",
  "weak_fit",
  "below_daily_cap",
  "not_scored",
  "job_closed",
  "already_shown",
];

/** A decision's main reason: the first code it carries. A withheld or filtered decision always has at least one. */
const reasonOf = (decision: DecisionView): Reason => decision.reason_codes[0] ?? "not_scored";

/**
 * Everything held back on a day, grouped by its main reason in the order a person wants to read it: the same job in two runs
 * of one day counts once. `total` is the true count of a group: only the filtered group can be larger than what the ledger
 * lists, since the run counts every job the constraints removed and the ledger keeps the best-ranked few.
 */
export function groupWhyNot(rows: DecisionView[], run: TodayMatches["run"]): { reason: Reason; listed: DecisionView[]; total: number }[] {
  const seen = new Set<string>();
  const groups = new Map<Reason, DecisionView[]>();
  for (const decision of rows) {
    const key = `${reasonOf(decision)}:${decision.job.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    groups.set(reasonOf(decision), [...(groups.get(reasonOf(decision)) ?? []), decision]);
  }
  return [...groups.keys()]
    .sort((a, b) => rank(a) - rank(b))
    .map((reason) => {
      const listed = groups.get(reason) ?? [];
      const total = reason === "hard_constraint" && run !== null ? Math.max(run.filtered, listed.length) : listed.length;
      return { reason, listed, total };
    });
}

const rank = (reason: Reason) => {
  const index = GROUP_ORDER.indexOf(reason);
  return index === -1 ? GROUP_ORDER.length : index;
};
