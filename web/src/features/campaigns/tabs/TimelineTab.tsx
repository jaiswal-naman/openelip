"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { CrewMark } from "@/components/ui/CrewPlate";
import { Pill } from "@/components/ui/Pill";
import { ErrorState } from "@/components/ui/States";
import { LocalTime } from "@/components/ui/Viewer";
import { type RecorderRow, blockedReasonCode, fetchOutcome, recordedSummary, recorderQuery } from "@/features/recorder/queries";
import { useApi } from "@/lib/api/context";
import { ACTION_STATUS_LABELS, AGENT_ROLE_LABELS, fetchFailureClause, reasonText } from "@/lib/labels";
import styles from "../campaigns.module.css";

/** Rows the candidate cares about first: outside actions, state changes and blocked ones; model and tool calls are still listed. */
function lineOf(row: RecorderRow): string {
  if (row.kind === "outside_action") return `${row.summary} (${ACTION_STATUS_LABELS[row.status] ?? row.status})`;
  return recordedSummary(row);
}

/** Consecutive rows that say the same thing, by the same agent: one group, newest first. */
function groupsOf(newest: RecorderRow[]): RecorderRow[][] {
  const same = (a: RecorderRow, b: RecorderRow) =>
    a.agent_role === b.agent_role && a.kind === b.kind && a.status === b.status && lineOf(a) === lineOf(b) && blockedReasonCode(a) === blockedReasonCode(b);
  const groups: RecorderRow[][] = [];
  for (const row of newest) {
    const last = groups.at(-1);
    if (last !== undefined && same(last[0], row)) last.push(row);
    else groups.push([row]);
  }
  return groups;
}

/** What a run of identical rows says once: "11 pages could not be read: the site sent the request to ...". */
function groupLine(rows: RecorderRow[]): string {
  const outcome = fetchOutcome(rows[0]);
  if (outcome === "ok") return `${rows.length} pages were read.`;
  if (outcome !== null) return `${rows.length} pages could not be read: ${fetchFailureClause(outcome)}.`;
  return `${lineOf(rows[0])} (${rows.length} times)`;
}

/**
 * Everything the agents did on this campaign, newest first, each row a link to its step in the flight recorder (GRD-03).
 * ponytail: no duration bars. A recorder row carries one moment (`created_at`), and the only second one an action has is
 * `executed_at`, which includes the hours the action waited for the person; there is no start and end per step to draw to scale.
 */
export function TimelineTab({ campaignId }: { campaignId: string }) {
  const api = useApi();
  const rows = useQuery(recorderQuery(api, campaignId));
  if (rows.isPending) return <p role="status">Loading the timeline...</p>;
  if (rows.isError) return <ErrorState what="Could not load the timeline." error={rows.error} onRetry={() => void rows.refetch()} />;
  if (rows.data.length === 0) return <p className="muted">Nothing has happened yet.</p>;
  const newest = [...rows.data].reverse();
  return (
    <ol className={styles.rows} aria-label="Timeline, newest first">
      {groupsOf(newest).map((group) => {
        const row = group[0];
        const reason = blockedReasonCode(row);
        return (
          <li key={row.id} className={styles.event}>
            <span className="t-data muted">
              <LocalTime iso={row.created_at} />
            </span>
            <span className={styles.who}>
              <CrewMark role={row.agent_role} />
              <span className="t-card">{AGENT_ROLE_LABELS[row.agent_role] ?? row.agent_role}</span>
            </span>
            <div className={styles.what}>
              {row.status === "blocked" && <Pill tone="bad">Blocked</Pill>}
              {group.length === 1 ? (
                <p>{lineOf(row)}</p>
              ) : (
                <details>
                  <summary>{groupLine(group)}</summary>
                  <ol className={styles.rows} aria-label={`The ${group.length} steps, newest first`}>
                    {group.map((each) => (
                      <li key={each.id} className={styles.groupRow}>
                        <span className="t-data muted">
                          <LocalTime iso={each.created_at} />
                        </span>
                        <Link className={styles.open} href={`/control/recorder?campaign_id=${campaignId}&step=${each.id}`}>
                          Open this step in the recorder
                        </Link>
                      </li>
                    ))}
                  </ol>
                </details>
              )}
              {reason !== null && <p>{reasonText(reason)}</p>}
            </div>
            {group.length === 1 && (
              <Link className={styles.open} href={`/control/recorder?campaign_id=${campaignId}&step=${row.id}`}>
                Open this step in the recorder
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}
