"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CheckGlyph } from "@/components/icons/design";
import { CompanyBadge } from "@/components/ui/CompanyBadge";
import kit from "@/components/ui/kit.module.css";
import { LinkButton } from "@/components/ui/LinkButton";
import { Panel } from "@/components/ui/Panel";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { CountBadge } from "@/components/ui/Tag";
import { useApi } from "@/lib/api/context";
import { isFailure } from "@/lib/api/errors";
import type { Run } from "@/lib/api/types";
import { formatMoney } from "@/lib/format";
import { AGENT_ROLE_LABELS } from "@/lib/labels";
import { useViewer, type Viewer } from "@/lib/viewer";
import { RUNS_LIMIT, runsQuery } from "./queries";
import {
  AgentChip,
  BucketDot,
  bucketOf,
  CampaignCell,
  clockOf,
  countBuckets,
  dayOf,
  type FilterItem,
  FilterPills,
  formatRunDuration,
  type RunBucket,
  shownBuckets,
  StatusBar,
  StatusTag,
  weekdayOf,
  zoneOf,
} from "./RunsViewParts";
import styles from "./runs.module.css";

const roleWord = (role: string) => (AGENT_ROLE_LABELS[role] ?? role).toLowerCase();
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Where the person reviews what a paused run proposed: the Chaser's follow-up on its tab, anything else on the packet. */
export function reviewHref(run: Run): string | null {
  if (run.campaign === null) return null;
  return `/app/campaigns/${run.campaign.id}?tab=${run.agent_role === "chaser" ? "follow-ups" : "packet"}`;
}

/** Where a blocked action is explained: the Operator's packet shows the Guardian's verdict; any other run, its recorder replay. */
export function blockedHref(run: Run): string {
  if (run.campaign !== null && run.agent_role === "operator") return `/app/campaigns/${run.campaign.id}?tab=packet`;
  return `/control/recorder?run_id=${run.id}`;
}

const STANDING: Record<RunBucket, string> = { running: "running", waiting: "paused", succeeded: "finished", failed: "failed", cancelled: "cancelled" };

/** "1 blocked action, on the running Airbnb operator"; across several runs, how many runs. Null when nothing was blocked. */
export function blockedLine(runs: Run[]): string | null {
  const hit = runs.filter((run) => run.blocked > 0);
  const total = hit.reduce((sum, run) => sum + run.blocked, 0);
  if (total === 0) return null;
  const what = plural(total, "blocked action");
  if (hit.length > 1) return `${what}, across ${hit.length} runs`;
  const [run] = hit;
  return `${what}, on the ${STANDING[bucketOf(run)]} ${run.campaign?.company_name ?? "matching"} ${roleWord(run.agent_role)}`;
}

/** The page "Agent runs" (design 17-agent-runs): where the runs stand, what waits on the person, and every run, newest first. */
export function RunsView() {
  const api = useApi();
  const router = useRouter();
  const viewer = useViewer();
  const runs = useQuery(runsQuery(api));

  // A session that ended while the page was open: back to sign-in, and return here afterwards.
  const sessionEnded = isFailure(runs.error, "unauthenticated");
  useEffect(() => {
    if (sessionEnded) router.replace(`/sign-in?next=${encodeURIComponent("/control/runs")}`);
  }, [sessionEnded, router]);

  const header = (
    <header className={styles.head}>
      <p className="t-eyebrow muted" suppressHydrationWarning>
        Agents · {weekdayOf(new Date(), viewer)}
      </p>
      <h1 className="t-page">Agent runs</h1>
      <p className={styles.lead}>Every run of your agents, newest first: the crew on each campaign and the matching that finds your jobs.</p>
    </header>
  );

  if (sessionEnded)
    return (
      <>
        {header}
        <p role="status">Your session has ended. Taking you to sign in.</p>
      </>
    );
  if (runs.isError)
    return (
      <>
        {header}
        <ErrorState what="Could not load your agent runs." error={runs.error} onRetry={() => void runs.refetch()} />
      </>
    );
  if (!runs.data)
    return (
      <>
        {header}
        <div className={styles.row2} aria-busy="true">
          <p role="status" className="sr-only">
            Loading your agent runs.
          </p>
          <div className={`${kit.panel} ${styles.statusPanel} ${styles.skel}`} />
          <div className={`${kit.panel} ${styles.waitPanel} ${styles.skel}`} />
        </div>
        <div className={`${kit.panel} ${styles.skel} ${styles.skelTall}`} />
      </>
    );
  const list = runs.data.runs;
  if (list.length === 0)
    return (
      <>
        {header}
        <EmptyState>
          Runs appear here once a match run or a campaign starts. Look through <Link href="/jobs">Jobs</Link> or open your{" "}
          <Link href="/app/campaigns">Applications</Link>.
        </EmptyState>
      </>
    );
  const capped = runs.data.next_cursor !== null;
  return (
    <>
      {header}
      <div className={styles.row2}>
        <StatusPanel runs={list} capped={capped} />
        <WaitingPanel runs={list} viewer={viewer} />
      </div>
      <AllRuns runs={list} viewer={viewer} capped={capped} />
    </>
  );
}

function StatusPanel({ runs, capped }: { runs: Run[]; capped: boolean }) {
  const counts = countBuckets(runs);
  const blocked = blockedLine(runs);
  return (
    <Panel
      title="Run status"
      sub={capped ? `Your latest ${runs.length} runs, by where they stand` : `All ${runs.length} runs, by where they stand`}
      action={{ href: "/control/recorder", label: "Replay a run" }}
      delay={60}
      className={styles.statusPanel}
    >
      <div className={styles.sbar}>
        <p className={styles.big}>
          <b>{runs.length}</b>
          <small>
            {runs.length === 1 ? "run" : "runs"} · {counts.running} running now
          </small>
        </p>
        <StatusBar counts={counts} total={runs.length} />
        <ul className={styles.legend}>
          {shownBuckets(counts).map((bucket) => (
            <li key={bucket.key}>
              <BucketDot bucket={bucket.key} />
              {bucket.label}
              <b>{counts[bucket.key]}</b>
            </li>
          ))}
        </ul>
      </div>
      {blocked !== null && (
        <p className={styles.blk}>
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="8.5" />
            <path d="M9 9l6 6M15 9l-6 6" />
          </svg>
          {blocked}
        </p>
      )}
    </Panel>
  );
}

/** Runs paused for the person's approval, then running runs the Guardian blocked something on. */
function WaitingPanel({ runs, viewer }: { runs: Run[]; viewer: Viewer }) {
  const waiting = runs.filter((run) => bucketOf(run) === "waiting");
  const blocked = runs.filter((run) => bucketOf(run) === "running" && run.blocked > 0);
  const onlyOperators = waiting.length > 0 && waiting.every((run) => run.agent_role === "operator");
  return (
    <Panel
      title="Waiting for you"
      sub={onlyOperators ? "Operators paused for your approval" : "Agents paused for your approval"}
      aside={<CountBadge tone={waiting.length === 0 ? "ok" : "bad"}>{waiting.length}</CountBadge>}
      delay={120}
      className={styles.waitPanel}
    >
      {waiting.length === 0 && blocked.length === 0 ? (
        <p className={styles.note}>Nothing is waiting for you. When an agent proposes something that would go out, it pauses here until you approve it.</p>
      ) : (
        <ul className={styles.ncards}>
          {waiting.map((run) => {
            const href = reviewHref(run);
            const company = run.campaign?.company_name ?? "Matching";
            return (
              <li key={run.id} className={styles.ncard}>
                <CompanyBadge name={company} />
                <div className={styles.ncardText}>
                  <b>{company}</b>
                  <small>
                    {AGENT_ROLE_LABELS[run.agent_role] ?? run.agent_role} · started {clockOf(run.started_at, viewer)}
                  </small>
                </div>
                {href !== null && (
                  <LinkButton href={href} variant="primary" size="sm" label={`Review ${company}`}>
                    <CheckGlyph size={14} />
                    Review
                  </LinkButton>
                )}
              </li>
            );
          })}
          {blocked.map((run) => {
            const company = run.campaign?.company_name ?? "Matching";
            return (
              <li key={run.id} className={styles.ncard}>
                <CompanyBadge name={company} />
                <div className={styles.ncardText}>
                  <b>{company}</b>
                  <small>
                    {plural(run.blocked, "blocked action")} · {roleWord(run.agent_role)} still running
                  </small>
                </div>
                <LinkButton href={blockedHref(run)} variant="secondary" size="sm" label={`See why, ${company}`}>
                  See why
                </LinkButton>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

/** The campaign filter: All, then each campaign by its newest run, then Matching. */
function campaignFilters(runs: Run[]): FilterItem<string>[] {
  const items = new Map<string, FilterItem<string>>();
  let matching = 0;
  for (const run of runs) {
    if (run.campaign === null) {
      matching += 1;
      continue;
    }
    const item = items.get(run.campaign.id) ?? { key: run.campaign.id, label: run.campaign.company_name, count: 0 };
    item.count += 1;
    items.set(run.campaign.id, item);
  }
  return [
    { key: "all", label: "All", count: runs.length },
    ...items.values(),
    ...(matching > 0 ? [{ key: "matching", label: "Matching", count: matching }] : []),
  ];
}

function AllRuns({ runs, viewer, capped }: { runs: Run[]; viewer: Viewer; capped: boolean }) {
  const [filter, setFilter] = useState("all");
  const filters = useMemo(() => campaignFilters(runs), [runs]);
  const shown = runs.filter((run) => filter === "all" || (filter === "matching" ? run.campaign === null : run.campaign?.id === filter));
  const days = new Set(runs.map((run) => dayOf(run.started_at, viewer)));
  const sub = [
    "Newest first",
    days.size === 1 ? `all on ${[...days][0]}` : null,
    `times in ${zoneOf(runs[0].started_at, viewer)}`,
    shown.length > 6 ? "scroll for more" : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <section className={`${kit.panel} rise`} style={{ ["--rise-delay" as string]: "180ms" }} aria-labelledby="all-runs">
      <div className={styles.thead}>
        <h2 className={kit.panelTitle}>
          <span id="all-runs">All runs</span>
          <small className={kit.panelSub}>{sub}</small>
        </h2>
        {filters.length > 2 && <FilterPills label="Filter runs by campaign" items={filters} value={filter} onChange={setFilter} />}
      </div>
      <div className={styles.scrollbox} tabIndex={0} role="region" aria-label="All runs table, scrolls">
        <table className={styles.table}>
          <caption className="sr-only">Your agent runs, newest first</caption>
          <thead>
            <tr>
              <th scope="col">Started</th>
              <th scope="col">Campaign</th>
              <th scope="col">Agent</th>
              <th scope="col">Status</th>
              <th scope="col" className={styles.num}>
                Blocked
              </th>
              <th scope="col" className={styles.num}>
                Cost
              </th>
              <th scope="col" className={styles.num}>
                Time
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((run) => (
              <RunRow key={run.id} run={run} viewer={viewer} />
            ))}
          </tbody>
        </table>
      </div>
      {capped && <p className={styles.note}>Showing your latest {RUNS_LIMIT} runs. Older runs are not shown here.</p>}
    </section>
  );
}

function RunRow({ run, viewer }: { run: Run; viewer: Viewer }) {
  const bucket = bucketOf(run);
  const review = reviewHref(run);
  const when = (
    <>
      <time dateTime={run.started_at}>{clockOf(run.started_at, viewer)}</time>
      <small>{dayOf(run.started_at, viewer)}</small>
    </>
  );
  return (
    <tr>
      <td>
        {run.source === "campaign" ? (
          <Link className={styles.when} href={`/control/recorder?run_id=${run.id}`} aria-label={`Replay the run started ${dayOf(run.started_at, viewer)} ${clockOf(run.started_at, viewer)}`}>
            {when}
          </Link>
        ) : (
          // A matching run is not a campaign run, so the recorder (which replays campaign runs) has nothing to open
          <span className={styles.when}>{when}</span>
        )}
      </td>
      <td>
        <CampaignCell run={run} name={run.campaign ? (text) => <Link href={`/app/campaigns/${run.campaign?.id}?tab=timeline`}>{text}</Link> : undefined} />
      </td>
      <td>
        <AgentChip role={run.agent_role} />
      </td>
      <td>
        <div className={styles.stl}>
          <StatusTag bucket={bucket} />
          {bucket === "waiting" && review !== null && <Link href={review}>Review and approve</Link>}
          {bucket === "failed" && run.source === "campaign" && (
            // The API gives no reason for a failed run, so the recorder, which holds its steps, is the way to find out
            <Link href={`/control/recorder?run_id=${run.id}`}>See what happened</Link>
          )}
        </div>
      </td>
      <td className={`${styles.num} ${run.blocked === 0 ? styles.mutedCell : ""}`}>
        {run.blocked > 0 ? (
          <Link href={blockedHref(run)} className={`${kit.tag} ${styles.blockedLink}`} data-tone="bad" aria-label={plural(run.blocked, "blocked action")}>
            {run.blocked}
          </Link>
        ) : (
          0
        )}
      </td>
      <td className={`${styles.num} ${run.cost_usd === null ? styles.mutedCell : styles.mono}`}>
        {run.cost_usd === null ? "Not recorded" : formatMoney(run.cost_usd, viewer.locale)}
      </td>
      <td className={`${styles.num} ${run.duration_ms === null ? styles.mutedCell : ""}`}>{formatRunDuration(run, viewer.locale)}</td>
    </tr>
  );
}
