import { queryOptions } from "@tanstack/react-query";
import type { Api } from "@/lib/api/client";
import { unwrap } from "@/lib/api/errors";

export type GroupBy = "month" | "task"; // "campaign" arrives with campaigns, in a later phase

export const controlKeys = {
  costs: (groupBy: GroupBy) => ["control", "costs", groupBy] as const,
  runs: ["control", "runs"] as const,
  evals: ["control", "evals"] as const,
  suiteHistory: (suite: string) => ["control", "evals", "history", suite] as const,
};

/** The most runs the API returns in one page. The ledger shows the latest of them and says so when there are more. */
export const RUNS_LIMIT = 100;

/** The signed-in person's own model cost, summed from the ledger. The API reads it under their id. */
export function costsQuery(api: Api, groupBy: GroupBy) {
  return queryOptions({
    queryKey: controlKeys.costs(groupBy),
    queryFn: ({ signal }) =>
      unwrap(api.GET("/v1/control/costs", { params: { query: { group_by: groupBy } }, signal })),
  });
}

/** Every agent run of the signed-in person, newest first: campaign crew runs and matching ("scout") runs. */
export function runsQuery(api: Api) {
  return queryOptions({
    queryKey: controlKeys.runs,
    queryFn: ({ signal }) => unwrap(api.GET("/v1/control/runs", { params: { query: { limit: RUNS_LIMIT } }, signal })),
  });
}

/** The scoreboard: each suite's latest recorded result (or null) and the wind tunnel. It holds nothing personal. */
export function evalsQuery(api: Api) {
  return queryOptions({
    queryKey: controlKeys.evals,
    queryFn: ({ signal }) => unwrap(api.GET("/v1/control/evals", { signal })),
  });
}

/** The newest results the history chart draws: one page of the suite's history. */
export const HISTORY_LIMIT = 12;

/** One suite's finished runs, newest first, each as the scoreboard shows its latest one: a score over time. */
export function suiteHistoryQuery(api: Api, suite: string) {
  return queryOptions({
    queryKey: controlKeys.suiteHistory(suite),
    queryFn: ({ signal }) =>
      unwrap(api.GET("/v1/control/evals/suites/{suite}/history", { params: { path: { suite }, query: { limit: HISTORY_LIMIT } }, signal })),
  });
}
