"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { CrewPlate } from "@/components/ui/CrewPlate";
import ledger from "@/components/ui/ledger.module.css";
import { Pill } from "@/components/ui/Pill";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { TitleBlock, type TitleCell } from "@/components/ui/TitleBlock";
import { Count, LocalTime } from "@/components/ui/Viewer";
import { type PendingApproval, pendingApprovalsQuery } from "@/features/campaigns/queries";
import { useApi } from "@/lib/api/context";
import { isFailure } from "@/lib/api/errors";
import type { Run, Runs } from "@/lib/api/types";
import { formatLatency, formatMoney } from "@/lib/format";
import { useViewer } from "@/lib/viewer";
import { RUNS_LIMIT, runsQuery } from "./queries";
import styles from "./runs.module.css";

const STATUS: Record<Run["status"], { tone: "ok" | "bad" | "unk" | "stage"; label: string }> = {
  running: { tone: "stage", label: "Running" },
  succeeded: { tone: "ok", label: "Succeeded" },
  failed: { tone: "bad", label: "Failed" },
  cancelled: { tone: "unk", label: "Cancelled" },
};

/**
 * A run parked for the person stays `running` in the API: the crew proposed something and waits for an answer, and the run
 * list carries no such state or reason. What can be told is joined here: an approval waiting on the run's campaign, proposed
 * by the agent whose kind of action it is (the Operator's packet, the Chaser's follow-up, the Twin's answer). Only the
 * newest running run of that agent on that campaign is the one parked.
 */
const ROLE_OF_KIND: Record<string, string> = { submit_application: "operator", send_follow_up: "chaser", twin_answer: "twin" };
const WAITING = { tone: "redline", label: "Waiting for you" } as const;

function waitingRunIds(runs: Run[], pending: PendingApproval[]): Set<string> {
  const asked = new Set(pending.map((approval) => `${approval.campaign_id}:${ROLE_OF_KIND[approval.kind]}`));
  const waiting = new Set<string>();
  for (const run of runs) {
    const key = `${run.campaign?.id}:${run.agent_role}`;
    if (run.status === "running" && asked.has(key)) {
      waiting.add(run.id);
      asked.delete(key); // runs are newest first: older running runs of the same agent are not the parked one
    }
  }
  return waiting;
}

const TRIGGER_LABELS: Record<string, string> = { nightly: "Nightly", onboarding: "First run", on_demand: "On request" };

/** "850 ms", "12 s", "4 m", "1 h 5 m". A run with no end yet has no duration, and says whether it is still going. */
function formatRunDuration(run: Run, locale: string | undefined): string {
  if (run.duration_ms === null) return run.status === "running" ? "Still running" : "Unknown";
  if (run.duration_ms < 60_000) return formatLatency(run.duration_ms, locale);
  const minutes = Math.round(run.duration_ms / 60_000);
  return minutes < 60 ? `${minutes} m` : `${Math.floor(minutes / 60)} h${minutes % 60 === 0 ? "" : ` ${minutes % 60} m`}`;
}

function cellsOf(data: Runs, waiting: Set<string>): TitleCell[] {
  const running = data.runs.filter((run) => run.status === "running" && !waiting.has(run.id)).length;
  const blocked = data.runs.reduce((sum, run) => sum + run.blocked, 0);
  return [
    { label: "Runs", value: data.runs.length },
    { label: "Running now", value: running, tone: running === 0 ? "muted" : undefined },
    ...(waiting.size > 0 ? [{ label: "Waiting for you", value: waiting.size, tone: "redline" as const }] : []),
    { label: "Blocked actions", value: blocked, tone: blocked === 0 ? "muted" : "redline" },
  ];
}

/** The page "Agent runs" (FRONTEND_UI 3.18): the person's own runs, newest first. */
export function RunsView() {
  const api = useApi();
  const runs = useQuery(runsQuery(api));
  const pending = useQuery(pendingApprovalsQuery(api)); // a failed read leaves every running run as running
  return (
    <>
      <TitleBlock
        title="Agent runs"
        lines={<p>Every run of your agents, newest first: the crew on each campaign and the matching that finds your jobs.</p>}
        cells={runs.data && runs.data.runs.length > 0 ? cellsOf(runs.data, waitingRunIds(runs.data.runs, pending.data ?? [])) : []}
      />
      <RunsList next="/control/runs" />
    </>
  );
}

/**
 * The ledger of runs, with its own loading, empty and error states. The recorder page shows it too, when it has no run
 * to replay; `next` is the page to come back to after signing in.
 */
export function RunsList({ next }: { next: string }) {
  const api = useApi();
  const router = useRouter();
  const runs = useQuery(runsQuery(api));
  const pending = useQuery(pendingApprovalsQuery(api));

  // A session that ended while the page was open: back to sign-in, and return here afterwards.
  const sessionEnded = isFailure(runs.error, "unauthenticated");
  useEffect(() => {
    if (sessionEnded) router.replace(`/sign-in?next=${encodeURIComponent(next)}`);
  }, [sessionEnded, router, next]);

  if (sessionEnded) return <p role="status">Your session has ended. Taking you to sign in.</p>;
  if (runs.isError) return <ErrorState what="Could not load your agent runs." error={runs.error} onRetry={() => void runs.refetch()} />;
  if (!runs.data)
    return (
      <p role="status" className="muted">
        Loading your agent runs.
      </p>
    );
  if (runs.data.runs.length === 0)
    return (
      <EmptyState>
        Runs appear here once a match run or a campaign starts. Look through <Link href="/jobs">Jobs</Link> or open your{" "}
        <Link href="/app/campaigns">Applications</Link>.
      </EmptyState>
    );
  return (
    <section className={styles.section} aria-labelledby="runs-heading">
      <h2 id="runs-heading" className="sr-only">
        Runs
      </h2>
      <RunsTable runs={runs.data.runs} waiting={waitingRunIds(runs.data.runs, pending.data ?? [])} />
      {runs.data.next_cursor !== null && (
        <p className={styles.note}>Showing your latest {RUNS_LIMIT} runs. Older runs are not shown here.</p>
      )}
    </section>
  );
}

function RunsTable({ runs, waiting }: { runs: Run[]; waiting: Set<string> }) {
  const { locale } = useViewer();
  return (
    <table className={ledger.table}>
      <caption className="sr-only">Your agent runs, newest first</caption>
      <thead>
        <tr>
          <th scope="col">Started</th>
          <th scope="col">Campaign</th>
          <th scope="col">Agent</th>
          <th scope="col">Status</th>
          <th scope="col" className={ledger.num}>
            Blocked
          </th>
          <th scope="col" className={ledger.num}>
            Cost
          </th>
          <th scope="col" className={ledger.num}>
            Time
          </th>
        </tr>
      </thead>
      <tbody>
        {runs.map((run) => {
          const status = waiting.has(run.id) ? WAITING : STATUS[run.status];
          return (
            <tr key={run.id}>
              <th scope="row">
                {run.source === "campaign" ? (
                  <Link href={`/control/recorder?run_id=${run.id}`}>
                    <LocalTime iso={run.started_at} />
                  </Link>
                ) : (
                  // A matching run is not a campaign run, so the recorder (which replays campaign runs) has nothing to open
                  <LocalTime iso={run.started_at} />
                )}
              </th>
              <td data-label="Campaign">
                {run.campaign ? (
                  <Link href={`/app/campaigns/${run.campaign.id}`}>{run.campaign.company_name}</Link>
                ) : (
                  <>
                    Matching
                    {run.trigger !== null && <span className={styles.sub}>{TRIGGER_LABELS[run.trigger] ?? run.trigger}</span>}
                  </>
                )}
                {run.campaign && <span className={styles.sub}>{run.campaign.title}</span>}
              </td>
              <td data-label="Agent">
                <CrewPlate role={run.agent_role} />
              </td>
              <td data-label="Status">
                <Pill tone={status.tone}>{status.label}</Pill>
                {waiting.has(run.id) && run.campaign && (
                  <span className={styles.sub}>
                    <Link href={`/app/campaigns/${run.campaign.id}`}>Review and approve</Link>
                  </span>
                )}
                {run.status === "failed" && run.source === "campaign" && (
                  // The API gives no reason for a failed run, so the recorder, which holds its steps, is the way to find out
                  <span className={styles.sub}>
                    <Link href={`/control/recorder?run_id=${run.id}`}>See what happened</Link>
                  </span>
                )}
              </td>
              <td className={ledger.num} data-label="Blocked">
                {run.blocked > 0 ? (
                  <Pill tone="bad">
                    <Count value={run.blocked} />
                  </Pill>
                ) : (
                  <Count value={run.blocked} />
                )}
              </td>
              <td className={ledger.num} data-label="Cost">
                {run.cost_usd === null ? "Not recorded" : formatMoney(run.cost_usd, locale)}
              </td>
              <td className={ledger.num} data-label="Time">
                {formatRunDuration(run, locale)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
