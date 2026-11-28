import { queryOptions } from "@tanstack/react-query";
import type { Api } from "@/lib/api/client";
import { unwrap } from "@/lib/api/errors";
import { fetchFailureClause } from "@/lib/labels";

/** One row of the flight recorder list (API 3.16 as 07-05 built it). `checks` are the Guardian's verdicts, each with a reason code. */
export type RecorderRow = {
  id: number;
  run_id: string;
  seq: number;
  created_at: string;
  agent_role: string;
  kind: "model_call" | "tool_call" | "state_change" | "outside_action";
  action_type: string | null;
  status: string;
  summary: string;
  outcome_code: string | null;
  cost_usd: string;
  evidence_count: number | null;
  checks: { check: string; passed: boolean; reason: string | null }[];
  approval: string | null;
  decided_at: string | null;
  executed_at: string | null;
};

/** One entry in full. */
export type RecorderEntry = {
  id: number;
  run_id: string;
  seq: number;
  created_at: string;
  agent_role: string;
  campaign_id: string | null;
  kind: RecorderRow["kind"];
  action_type: string | null;
  status: string;
  summary: string;
  inputs: Record<string, unknown> | null;
  evidence: unknown[] | null;
  payload: Record<string, unknown> | null;
  policy_decision: string | null;
  policy_version: string | null;
  undo_until: string | null;
  executed_at: string | null;
  outcome_code: string | null;
  cost_usd: string;
  checks: { id: number; check: string; passed: boolean; reason_code: string | null; details: Record<string, unknown> | null; checked_at: string }[];
  approval: { id: string; status: string; requested_at: string; decided_at: string | null; decided_via: string | null; note: string | null } | null;
  model_calls: { id: number; task: string; prompt_version: string; outcome: string; cost_microusd: number | null }[];
};

export const recorderKeys = {
  list: (campaignId: string) => ["recorder", "list", campaignId] as const,
  run: (runId: string) => ["recorder", "run", runId] as const,
  entry: (id: number) => ["recorder", "entry", id] as const,
};

const PAGE = 200;

export function recorderQuery(api: Api, campaignId: string) {
  return queryOptions({
    queryKey: recorderKeys.list(campaignId),
    queryFn: async ({ signal }) =>
      (await unwrap(api.GET("/v1/control/recorder", { params: { query: { campaign_id: campaignId, limit: PAGE } }, signal }))) as unknown as RecorderRow[],
  });
}

/** One run's steps, from the run's own id (the Agent runs list opens this). */
export function recorderRunQuery(api: Api, runId: string) {
  return queryOptions({
    queryKey: recorderKeys.run(runId),
    queryFn: async ({ signal }) =>
      (await unwrap(api.GET("/v1/control/recorder", { params: { query: { run_id: runId, limit: PAGE } }, signal }))) as unknown as RecorderRow[],
  });
}

export function recorderEntryQuery(api: Api, id: number) {
  return queryOptions({
    queryKey: recorderKeys.entry(id),
    queryFn: async ({ signal }) => (await unwrap(api.GET("/v1/control/recorder/{entry_id}", { params: { path: { entry_id: id } }, signal }))) as unknown as RecorderEntry,
  });
}

/** The words for why a row did not go ahead: the outcome's code, else the first failed check's. Empty when nothing was refused. */
export function blockedReasonCode(row: Pick<RecorderRow, "status" | "outcome_code" | "checks">): string | null {
  if (row.status !== "blocked") return null;
  return row.outcome_code ?? row.checks.find((check) => !check.passed)?.reason ?? null;
}

const FETCH_SUMMARY = /^Fetched a public page: (.+)\.$/;

/** The outcome of a public-page fetch row (`ok` or a failure code), or null for any other row. The summary carries it when outcome_code is empty. */
export function fetchOutcome(row: Pick<RecorderRow, "kind" | "summary" | "outcome_code">): string | null {
  if (row.kind !== "tool_call") return null;
  const found = FETCH_SUMMARY.exec(row.summary);
  return found === null ? null : (row.outcome_code ?? found[1]);
}

/** A row's summary in plain words: a page fetch says what happened to the page, not the code it ended with. Any other row is its own summary. */
export function recordedSummary(row: Pick<RecorderRow, "kind" | "summary" | "outcome_code">): string {
  const outcome = fetchOutcome(row);
  if (outcome === null) return row.summary;
  return outcome === "ok" ? "Read a public page." : `A public page could not be read: ${fetchFailureClause(outcome)}.`;
}
