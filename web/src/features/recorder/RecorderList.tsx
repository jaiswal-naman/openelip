"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useState } from "react";
import kit from "@/components/ui/kit.module.css";
import { Panel } from "@/components/ui/Panel";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Tag } from "@/components/ui/Tag";
import { RUNS_LIMIT, runsQuery } from "@/features/control/queries";
import {
  AgentChip,
  BUCKET_COLOR,
  BucketDot,
  bucketOf,
  bucketSentence,
  CampaignCell,
  clockOf,
  countBuckets,
  dayOf,
  type FilterItem,
  FilterPills,
  formatRunDuration,
  type RunBucket,
  shownBuckets,
  StatusTag,
  zoneOf,
} from "@/features/control/RunsViewParts";
import { useApi } from "@/lib/api/context";
import { isFailure } from "@/lib/api/errors";
import type { Run } from "@/lib/api/types";
import { formatMoney } from "@/lib/format";
import { AGENT_ROLE_LABELS } from "@/lib/labels";
import { useViewer, type Viewer } from "@/lib/viewer";
import styles from "./recorderList.module.css";

/** The newest day's runs: the dot chart draws one day, so its hours can be read. */
export function newestDay(runs: Run[], viewer: Viewer): Run[] {
  if (runs.length === 0) return [];
  const day = dayOf(runs[0].started_at, viewer);
  return runs.filter((run) => dayOf(run.started_at, viewer) === day);
}

const MINUTE = 60_000;
const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 180, 360];

/** Round the span out to a step that gives at most six intervals: the ticks of the time axis. */
export function axisOf(first: number, last: number): { from: number; to: number; step: number } {
  const span = Math.max(last - first, MINUTE);
  const step = (STEPS.find((minutes) => span / (minutes * MINUTE) <= 6) ?? 360) * MINUTE;
  const from = Math.floor(first / step) * step;
  const to = Math.max(from + step, Math.ceil(last / step) * step);
  return { from, to, step };
}

const MAX_LANES = 6;
const LEFT = 90;
const RIGHT = 880;
const GAP = 9; // between stacked dots, in chart units

type Lane = { key: string; label: string; first: number; dots: { run: Run; x: number; y: number }[] };

/**
 * One lane per campaign (and one for matching), oldest at the top, each run a dot at its start time. Dots started in the same
 * minute stack up and down around the lane's line so each one stays visible.
 */
export function lanesOf(runs: Run[], from: number, to: number): { lanes: Lane[]; height: number; dropped: number } {
  const groups = new Map<string, Lane>();
  for (const run of [...runs].reverse()) {
    const key = run.campaign?.id ?? "matching";
    const at = Date.parse(run.started_at);
    const lane = groups.get(key) ?? { key, label: run.campaign?.company_name ?? "Matching", first: at, dots: [] };
    lane.dots.push({ run, x: LEFT + ((at - from) / (to - from)) * (RIGHT - LEFT), y: 0 });
    groups.set(key, lane);
  }
  const all = [...groups.values()];
  // Keep the lanes with the newest runs, then draw them oldest first
  const kept = all
    .sort((a, b) => Date.parse(b.dots[b.dots.length - 1].run.started_at) - Date.parse(a.dots[a.dots.length - 1].run.started_at))
    .slice(0, MAX_LANES)
    .sort((a, b) => a.first - b.first);
  let tallest = 1;
  for (const lane of kept) {
    // Cluster dots closer than one dot's width, then stack each cluster around the line
    const clusters: { x: number; dots: Lane["dots"] }[] = [];
    for (const dot of lane.dots) {
      const last = clusters[clusters.length - 1];
      if (last !== undefined && dot.x - last.x < GAP) last.dots.push(dot);
      else clusters.push({ x: dot.x, dots: [dot] });
    }
    for (const cluster of clusters) {
      tallest = Math.max(tallest, cluster.dots.length);
      cluster.dots.forEach((dot, n) => {
        dot.x = cluster.x;
        dot.y = (n - (cluster.dots.length - 1) / 2) * GAP;
      });
    }
  }
  const height = Math.max(34, tallest * GAP + 10);
  return { lanes: kept, height, dropped: all.length - kept.length };
}

function shortLabel(text: string): string {
  return text.length > 13 ? `${text.slice(0, 12)}…` : text;
}

/** The dot chart (design 18 "When each run started"): lanes by campaign, one dot per run, coloured by where it stands. */
function StartChart({ runs, viewer }: { runs: Run[]; viewer: Viewer }) {
  const times = runs.map((run) => Date.parse(run.started_at));
  const { from, to, step } = axisOf(Math.min(...times), Math.max(...times));
  const { lanes, height } = lanesOf(runs, from, to);
  const top = 22;
  const bottom = top + (lanes.length - 1) * height;
  const total = bottom + 32;
  const ticks: number[] = [];
  for (let at = from; at <= to; at += step) ticks.push(at);
  const xOf = (at: number) => LEFT + ((at - from) / (to - from)) * (RIGHT - LEFT);
  const described = lanes
    .map((lane) => `${lane.label}: ${lane.dots.map((dot) => `${clockOf(dot.run.started_at, viewer)} (${bucketOf(dot.run).replace("waiting", "waiting for you")})`).join(", ")}`)
    .join("; ");
  return (
    <svg className={styles.lane} viewBox={`0 0 900 ${total}`} role="img" aria-label={`Run start times on ${dayOf(runs[0].started_at, viewer)}. ${described}.`}>
      <g className={styles.vg}>
        {ticks.map((at) => (
          <line key={at} x1={xOf(at)} y1={8} x2={xOf(at)} y2={bottom + 12} />
        ))}
      </g>
      <g className={styles.hg}>
        {lanes.map((lane, n) => (
          <line key={lane.key} x1={LEFT} y1={top + n * height} x2={RIGHT} y2={top + n * height} />
        ))}
      </g>
      <g className={styles.yl}>
        {lanes.map((lane, n) => (
          <text key={lane.key} x={0} y={top + n * height + 4}>
            {shortLabel(lane.label)}
          </text>
        ))}
      </g>
      <g className={styles.ax}>
        {ticks.map((at) => (
          <text key={at} x={xOf(at)} y={total - 3} textAnchor="middle">
            {clockOf(new Date(at).toISOString(), viewer)}
          </text>
        ))}
      </g>
      <g className={styles.dots}>
        {lanes.flatMap((lane, n) =>
          lane.dots.map((dot) => <circle key={dot.run.id} cx={dot.x} cy={top + n * height + dot.y} r={4.6} style={{ fill: BUCKET_COLOR[bucketOf(dot.run)] }} />),
        )}
      </g>
    </svg>
  );
}

/** The flight recorder's first screen (design 18-flight-recorder-list): when each run started, and every run to choose from. */
export function RecorderList() {
  const api = useApi();
  const router = useRouter();
  const viewer = useViewer();
  const runs = useQuery(runsQuery(api));
  const [filter, setFilter] = useState<RunBucket | "all">("all");

  const sessionEnded = isFailure(runs.error, "unauthenticated");
  useEffect(() => {
    if (sessionEnded) router.replace(`/sign-in?next=${encodeURIComponent("/control/recorder")}`);
  }, [sessionEnded, router]);

  const header = (
    <header className={styles.head}>
      <p className="t-eyebrow muted">Agents · Flight recorder</p>
      <h1 className="t-page">Flight recorder</h1>
      <p className={styles.lead}>Choose a run to replay it step by step.</p>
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
        <p role="status" className="sr-only">
          Loading your agent runs.
        </p>
        <div className={`${kit.panel} ${styles.skel}`} aria-hidden="true" />
        <div className={`${kit.panel} ${styles.skel} ${styles.skelTall}`} aria-hidden="true" />
      </>
    );
  const list = runs.data.runs;
  if (list.length === 0)
    return (
      <>
        {header}
        <EmptyState>
          Nothing to replay yet. Runs appear here once a campaign starts: open your <Link href="/app/campaigns">Applications</Link>.
        </EmptyState>
      </>
    );

  const day = newestDay(list, viewer);
  const dayCounts = countBuckets(day);
  const firstAt = day[day.length - 1].started_at;
  const lastAt = day[0].started_at;
  const { from, to } = axisOf(Date.parse(firstAt), Date.parse(lastAt));
  const zone = zoneOf(lastAt, viewer);
  const { dropped } = lanesOf(day, from, to);

  const counts = countBuckets(list);
  const filters: FilterItem<RunBucket | "all">[] = [
    { key: "all", label: "All", count: list.length },
    ...shownBuckets(counts).map((bucket) => ({ key: bucket.key, label: bucket.label, count: counts[bucket.key] })),
  ];
  const shown = list.filter((run) => filter === "all" || bucketOf(run) === filter);
  const groups: { day: string; runs: Run[] }[] = [];
  for (const run of shown) {
    const key = dayOf(run.started_at, viewer);
    const last = groups[groups.length - 1];
    if (last?.day === key) last.runs.push(run);
    else groups.push({ day: key, runs: [run] });
  }

  return (
    <>
      {header}
      <Panel
        title="When each run started"
        sub={`${dayOf(lastAt, viewer)}, ${clockOf(new Date(from).toISOString(), viewer)} to ${clockOf(new Date(to).toISOString(), viewer)} ${zone} · one dot per run${
          day.length < list.length ? " · newest day" : ""
        }${dropped > 0 ? ` · the ${MAX_LANES} latest campaigns` : ""}`}
        aside={
          <div className={styles.hr}>
            <ul className={styles.legend} aria-label={bucketSentence(day.length, dayCounts)}>
              {shownBuckets(dayCounts).map((bucket) => (
                <li key={bucket.key}>
                  <BucketDot bucket={bucket.key} />
                  {bucket.label} {dayCounts[bucket.key]}
                </li>
              ))}
            </ul>
            <Link href="/control/runs" className={kit.panelLink}>
              Agent runs{" "}
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </Link>
          </div>
        }
        delay={60}
        className={styles.chartPanel}
      >
        <div className={styles.chartScroll}>
          <StartChart runs={day} viewer={viewer} />
        </div>
      </Panel>

      <section className={`${kit.panel} rise`} style={{ ["--rise-delay" as string]: "120ms" }} aria-labelledby="replay-runs">
        <div className={styles.thead}>
          <h2 className={kit.panelTitle}>
            <span id="replay-runs">Runs</span>
            <small className={kit.panelSub}>Newest first · select one to replay{shown.length > 5 ? " · scroll for more" : ""}</small>
          </h2>
          <FilterPills label="Filter runs by status" items={filters} value={filter} onChange={setFilter} />
        </div>
        <div className={styles.scrollbox} tabIndex={0} role="region" aria-label="Runs list, scrolls">
          {shown.length === 0 && <p className={styles.none}>No runs with this status.</p>}
          {groups.map((group) => (
            <Fragment key={group.day}>
              <h3 className={styles.dayh}>
                {group.day} · {zoneOf(group.runs[0].started_at, viewer)}
              </h3>
              <ul className={styles.runs}>
                {group.runs.map((run) => (
                  <li key={run.id}>
                    <RunLine run={run} viewer={viewer} />
                  </li>
                ))}
              </ul>
            </Fragment>
          ))}
        </div>
        {runs.data.next_cursor !== null && <p className={styles.none}>Showing your latest {RUNS_LIMIT} runs. Older runs are not shown here.</p>}
      </section>
    </>
  );
}

function RunLine({ run, viewer }: { run: Run; viewer: Viewer }) {
  const bucket = bucketOf(run);
  const body = (
    <>
      <time className={styles.t} dateTime={run.started_at}>
        {clockOf(run.started_at, viewer)}
      </time>
      <CampaignCell run={run} />
      <AgentChip role={run.agent_role} />
      <span className={styles.st}>
        <StatusTag bucket={bucket} />
        {run.blocked > 0 && <Tag tone="bad">{run.blocked} blocked</Tag>}
      </span>
      <span className={`${styles.num} ${run.cost_usd === null ? styles.muted : styles.mono}`}>
        {run.cost_usd === null ? "Not recorded" : formatMoney(run.cost_usd, viewer.locale)}
      </span>
      <span className={`${styles.num} ${run.duration_ms === null ? styles.muted : ""}`}>{formatRunDuration(run, viewer.locale)}</span>
      {run.source === "campaign" ? (
        <svg className={styles.go} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
          <path d="M9 6l6 6-6 6" />
        </svg>
      ) : (
        <span />
      )}
    </>
  );
  // A matching run has no recorded steps to replay (the recorder holds campaign runs), so it is a row, not a link
  if (run.source !== "campaign") return <div className={styles.rr}>{body}</div>;
  return (
    <Link className={styles.rr} href={`/control/recorder?run_id=${run.id}`} aria-label={`Replay: ${run.campaign?.company_name ?? "Matching"}, ${AGENT_ROLE_LABELS[run.agent_role] ?? run.agent_role}, started ${dayOf(run.started_at, viewer)} ${clockOf(run.started_at, viewer)}, ${bucket === "waiting" ? "waiting for you" : bucket}`}>
      {body}
    </Link>
  );
}
