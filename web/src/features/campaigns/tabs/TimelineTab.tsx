"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { ArrowRightGlyph } from "@/components/icons/design";
import { WarningIcon } from "@/components/icons/icons";
import { CrewMark } from "@/components/ui/CrewPlate";
import { Panel } from "@/components/ui/Panel";
import { Pill } from "@/components/ui/Pill";
import { ErrorState } from "@/components/ui/States";
import { Timeline } from "@/components/ui/Timeline";
import { LocalTime } from "@/components/ui/Viewer";
import { type RecorderRow, blockedReasonCode, fetchOutcome, recordedSummary, recorderQuery } from "@/features/recorder/queries";
import { useApi } from "@/lib/api/context";
import { ACTION_STATUS_LABELS, AGENT_ROLE_LABELS, fetchFailureClause, reasonText } from "@/lib/labels";
import styles from "./timeline.module.css";

/** How many events show before "Show more": the panel stays inside one screen (CLOUD_LANES: no long pages). */
export const TIMELINE_PAGE = 8;

// Statuses of a step that has not finished: its ring stays open (the design's accent ring), neither green nor red.
const OPEN_STATUSES = new Set(["awaiting_approval", "proposed", "scheduled", "running", "pending", "waiting"]);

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

/** Red when the step was refused or failed (a page that could not be read counts), open while it waits, else green. */
function toneOf(row: RecorderRow): "ok" | "bad" | undefined {
  const outcome = fetchOutcome(row);
  if (row.status === "blocked" || row.status === "failed" || (outcome !== null && outcome !== "ok")) return "bad";
  if (OPEN_STATUSES.has(row.status)) return undefined;
  return "ok";
}

const roleName = (role: string) => AGENT_ROLE_LABELS[role] ?? role;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const stepHref = (campaignId: string, id: number) => `/control/recorder?campaign_id=${campaignId}&step=${id}`;

function OpenStep({ href }: { href: string }) {
  return (
    <Link className={styles.open} href={href}>
      Open this step in the recorder <ArrowRightGlyph />
    </Link>
  );
}

function Skeleton() {
  return (
    <div className={styles.skeleton} role="status" aria-label="Loading the timeline...">
      {Array.from({ length: 5 }, (_, index) => (
        <span key={index} />
      ))}
    </div>
  );
}

/**
 * What the crew did on this campaign (design 10-campaign-timeline): agent filter chips with counts, then every step newest
 * first on a rail, each a link to its step in the flight recorder (GRD-03). Identical consecutive rows fold into one.
 * ponytail: no duration bars. A recorder row carries one moment (`created_at`), and the only second one an action has is
 * `executed_at`, which includes the hours the action waited for the person; there is no start and end per step to draw to scale.
 */
export function TimelineTab({ campaignId }: { campaignId: string }) {
  const api = useApi();
  const rows = useQuery(recorderQuery(api, campaignId));
  const [who, setWho] = useState<string>("all");
  const [shown, setShown] = useState(TIMELINE_PAGE);

  const recorder = `/control/recorder?campaign_id=${campaignId}`;
  const groups = rows.data === undefined ? [] : groupsOf([...rows.data].reverse());
  const roles = [...new Set(groups.map((group) => group[0].agent_role))];
  const latest = groups[0]?.[0].created_at;
  const sub =
    latest === undefined ? (
      "Every step the agents took, newest first"
    ) : (
      <>
        {plural(groups.length, "step", "steps")} by {plural(roles.length, "agent", "agents")}, <LocalTime iso={latest} />
      </>
    );

  let body;
  if (rows.isPending) body = <Skeleton />;
  else if (rows.isError) body = <ErrorState what="Could not load the timeline." error={rows.error} onRetry={() => void rows.refetch()} />;
  else if (groups.length === 0) body = <p className={styles.empty}>Nothing has happened yet. The crew&apos;s steps appear here as they happen.</p>;
  else {
    const picked = who === "all" ? groups : groups.filter((group) => group[0].agent_role === who);
    const visible = picked.slice(0, shown);
    const filters = [{ id: "all", label: "All", count: groups.length }, ...roles.map((role) => ({ id: role, label: roleName(role), count: groups.filter((group) => group[0].agent_role === role).length }))];
    body = (
      <>
        {roles.length > 1 && (
          <div className={styles.filters} role="group" aria-label="Filter by agent">
            {filters.map((filter) => (
              <button
                key={filter.id}
                type="button"
                className={styles.filter}
                data-all={filter.id === "all" || undefined}
                aria-pressed={who === filter.id}
                aria-label={`${filter.label}, ${plural(filter.count, "step", "steps")}`}
                onClick={() => {
                  setWho(filter.id);
                  setShown(TIMELINE_PAGE);
                }}
              >
                {filter.id !== "all" && <CrewMark role={filter.id} />}
                {filter.label}
                <em>{filter.count}</em>
              </button>
            ))}
          </div>
        )}
        <Timeline
          label="Timeline, newest first"
          items={visible.map((group) => {
            const row = group[0];
            const reason = blockedReasonCode(row);
            const tone = toneOf(row);
            return {
              key: String(row.id),
              tone,
              children: (
                <div className={styles.event} data-tone={tone}>
                  <span className={styles.time}>
                    <LocalTime iso={row.created_at} />
                  </span>
                  <span className={styles.who}>
                    <CrewMark role={row.agent_role} />
                    {roleName(row.agent_role)}
                  </span>
                  <div className={styles.what}>
                    {row.status === "blocked" && <Pill tone="bad">Blocked</Pill>}
                    {group.length === 1 ? (
                      <p>
                        {tone === "bad" && row.status !== "blocked" && <span className={styles.warn} aria-hidden="true"><WarningIcon /></span>}
                        {lineOf(row)}
                      </p>
                    ) : (
                      <details className={styles.group}>
                        <summary>
                          {tone === "bad" && <span className={styles.warn} aria-hidden="true"><WarningIcon /></span>}
                          {groupLine(group)}
                        </summary>
                        <ol className={styles.inner} aria-label={`The ${group.length} steps, newest first`}>
                          {group.map((each) => (
                            <li key={each.id}>
                              <span className={styles.time}>
                                <LocalTime iso={each.created_at} />
                              </span>
                              <OpenStep href={stepHref(campaignId, each.id)} />
                            </li>
                          ))}
                        </ol>
                      </details>
                    )}
                    {reason !== null && <p className={styles.reason}>{reasonText(reason)}</p>}
                  </div>
                  {group.length === 1 && <OpenStep href={stepHref(campaignId, row.id)} />}
                </div>
              ),
            };
          })}
        />
        {picked.length > visible.length && (
          <button type="button" className={styles.more} onClick={() => setShown((count) => count + TIMELINE_PAGE)}>
            Show {Math.min(TIMELINE_PAGE, picked.length - visible.length)} more of {picked.length - visible.length}
          </button>
        )}
      </>
    );
  }

  return (
    <Panel title="What the crew did" sub={sub} action={{ href: recorder, label: "Flight recorder" }}>
      {body}
    </Panel>
  );
}
