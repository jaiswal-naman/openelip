"use client";

import type { ReactNode } from "react";
import { CompanyBadge } from "@/components/ui/CompanyBadge";
import { crewInitials } from "@/components/ui/CrewPlate";
import kit from "@/components/ui/kit.module.css";
import type { Run } from "@/lib/api/types";
import { formatLatency } from "@/lib/format";
import { AGENT_ROLE_LABELS } from "@/lib/labels";
import type { Viewer } from "@/lib/viewer";
import styles from "./runs.module.css";

/**
 * The pieces the Agent runs page and the flight recorder's run list share (design 17 and 18): where a run stands, its
 * status tag, the campaign cell, the status bar and the filter pills, and the clock and day a run started in the viewer's zone.
 */

/** Where a run stands. "waiting" is a running run the API flags `waiting_for_approval`: the crew proposed and waits on the person. */
export type RunBucket = "succeeded" | "running" | "waiting" | "failed" | "cancelled";

export const BUCKETS: { key: RunBucket; label: string }[] = [
  { key: "succeeded", label: "Succeeded" },
  { key: "running", label: "Running" },
  { key: "waiting", label: "Waiting for you" },
  { key: "failed", label: "Failed" },
  { key: "cancelled", label: "Cancelled" },
];

export function bucketOf(run: Pick<Run, "status" | "waiting_for_approval">): RunBucket {
  if (run.waiting_for_approval && (run.status === "running" || run.status === "succeeded")) return "waiting";
  return run.status;
}

export function countBuckets(runs: Run[]): Record<RunBucket, number> {
  const counts: Record<RunBucket, number> = { succeeded: 0, running: 0, waiting: 0, failed: 0, cancelled: 0 };
  for (const run of runs) counts[bucketOf(run)] += 1;
  return counts;
}

/** The buckets to show: the four the design draws, plus Cancelled only when a run was cancelled. */
export function shownBuckets(counts: Record<RunBucket, number>) {
  return BUCKETS.filter((bucket) => bucket.key !== "cancelled" || counts.cancelled > 0);
}

export const TRIGGER_LABELS: Record<string, string> = { nightly: "Nightly", onboarding: "First run", on_demand: "On request" };

/** "850 ms", "12 s", "4 m", "1 h 5 m". A run with no end yet has no duration, and says whether it is still going. */
export function formatRunDuration(run: Pick<Run, "duration_ms" | "status">, locale: string | undefined): string {
  if (run.duration_ms === null) return run.status === "running" ? "Still running" : "Unknown";
  if (run.duration_ms < 60_000) return formatLatency(run.duration_ms, locale);
  const minutes = Math.round(run.duration_ms / 60_000);
  return minutes < 60 ? `${minutes} m` : `${Math.floor(minutes / 60)} h${minutes % 60 === 0 ? "" : ` ${minutes % 60} m`}`;
}

function parts(iso: string, viewer: Viewer, options: Intl.DateTimeFormatOptions) {
  const found = new Intl.DateTimeFormat(viewer.locale, { timeZone: viewer.timeZone, ...options }).formatToParts(new Date(iso));
  return (type: Intl.DateTimeFormatPartTypes) => found.find((part) => part.type === type)?.value ?? "";
}

/** "20:36" in the viewer's zone. */
export function clockOf(iso: string, viewer: Viewer): string {
  const part = parts(iso, viewer, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return `${part("hour")}:${part("minute")}`;
}

/** "28 Nov" in the viewer's zone: the key that groups runs by day, too. */
export function dayOf(iso: string, viewer: Viewer): string {
  const part = parts(iso, viewer, { day: "numeric", month: "short" });
  return `${part("day")} ${part("month")}`;
}

/** "GMT+5:30": the viewer's offset at that moment, so the times beside it can be read. */
export function zoneOf(iso: string, viewer: Viewer): string {
  return parts(iso, viewer, { timeZoneName: "shortOffset" })("timeZoneName") || viewer.timeZone;
}

/** "SATURDAY, NOV 28"-style eyebrow date: the weekday and date in the viewer's zone. */
export function weekdayOf(date: Date, viewer: Viewer): string {
  return new Intl.DateTimeFormat(viewer.locale, { timeZone: viewer.timeZone, weekday: "long", month: "short", day: "numeric" }).format(date);
}

/** The status tag: a live dot while running, a warning while waiting on the person, a cross when it failed. Never colour alone. */
export function StatusTag({ bucket }: { bucket: RunBucket }) {
  const label = BUCKETS.find((one) => one.key === bucket)?.label ?? bucket;
  return (
    <span className={`${kit.tag} ${styles.status}`} data-bucket={bucket}>
      {bucket === "running" && <i className={styles.liveDot} aria-hidden="true" />}
      {bucket === "waiting" && (
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M12 4l9 16H3z" />
          <path d="M12 10v4M12 17h.01" />
        </svg>
      )}
      {bucket === "failed" && (
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M7 7l10 10M17 7L7 17" />
        </svg>
      )}
      {label}
    </span>
  );
}

/** The matching run's mark: a magnifier with a tick, in the company badge's round frame. */
function MatchingBadge() {
  return (
    <span className={kit.badge} aria-hidden="true">
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={styles.matchMark}>
        <circle cx="10.5" cy="10.5" r="6" />
        <path d="M19.5 19.5l-4.6-4.6" />
        <path d="M8 10.5l1.8 1.8 3-3.3" />
      </svg>
    </span>
  );
}

/** The campaign cell: the company's badge, its name (a link when `name` is given one) and the role, or "Matching" and its trigger. */
export function CampaignCell({ run, name }: { run: Run; name?: (text: string) => ReactNode }) {
  if (run.campaign === null)
    return (
      <span className={styles.camp}>
        <MatchingBadge />
        <span className={styles.campText}>
          <b>Matching</b>
          {run.trigger !== null && <small>{TRIGGER_LABELS[run.trigger] ?? run.trigger}</small>}
        </span>
      </span>
    );
  return (
    <span className={styles.camp}>
      <CompanyBadge name={run.campaign.company_name} />
      <span className={styles.campText}>
        <b>{name ? name(run.campaign.company_name) : run.campaign.company_name}</b>
        <small title={run.campaign.title}>{run.campaign.title}</small>
      </span>
    </span>
  );
}

/** Colours of the status buckets, as tokens (dark mode turns them silver and muted). */
export const BUCKET_COLOR: Record<RunBucket, string> = {
  succeeded: "var(--chart-green)",
  running: "var(--chart-on-solid)",
  waiting: "var(--chart-amber)",
  failed: "var(--chart-red)",
  cancelled: "var(--chart-grey)",
};

/** The legend's dot for a bucket. */
export function BucketDot({ bucket }: { bucket: RunBucket }) {
  return <i className={styles.dot} style={{ background: BUCKET_COLOR[bucket] }} aria-hidden="true" />;
}

/** "14 runs: 10 succeeded, 1 running, 2 waiting for you, 1 failed": the bar's and the chart's accessible numbers. */
export function bucketSentence(total: number, counts: Record<RunBucket, number>): string {
  const listed = shownBuckets(counts).map((bucket) => `${counts[bucket.key]} ${bucket.label.toLowerCase()}`);
  return `${total} ${total === 1 ? "run" : "runs"}: ${listed.join(", ")}`;
}

/** The status bar (design .sbar svg): one rounded segment per bucket, its width its share of the runs, 2 units apart. */
export function StatusBar({ counts, total }: { counts: Record<RunBucket, number>; total: number }) {
  const width = 280;
  const shown = shownBuckets(counts).filter((bucket) => counts[bucket.key] > 0);
  const gaps = Math.max(0, shown.length - 1) * 2;
  const widths = shown.map((bucket) => (total === 0 ? 0 : ((width - gaps) * counts[bucket.key]) / total));
  const starts = widths.map((_, n) => widths.slice(0, n).reduce((sum, w) => sum + w + 2, 0));
  return (
    <svg viewBox={`0 0 ${width} 12`} width="100%" height="12" preserveAspectRatio="none" role="img" aria-label={bucketSentence(total, counts)}>
      {shown.map((bucket, n) => (
        <rect key={bucket.key} x={starts[n]} y={0} width={widths[n]} height={12} rx={4} style={{ fill: BUCKET_COLOR[bucket.key] }} />
      ))}
    </svg>
  );
}

export type FilterItem<K extends string> = { key: K; label: string; count: number };

/** The filter pills (design .ftabs): toggle buttons with aria-pressed, the current one a white segment. */
export function FilterPills<K extends string>({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: FilterItem<K>[];
  value: K;
  onChange: (key: K) => void;
}) {
  return (
    <div className={styles.ftabs} role="group" aria-label={label}>
      {items.map((item) => (
        <button key={item.key} type="button" aria-pressed={item.key === value} onClick={() => onChange(item.key)}>
          {item.label}
          <em>{item.count}</em>
        </button>
      ))}
    </div>
  );
}

/** The agent (design .ag): its two letters in a small round mark, then its name. */
export function AgentChip({ role, size }: { role: string; size?: "lg" }) {
  return (
    <span className={styles.ag} data-size={size}>
      <i aria-hidden="true">{crewInitials(role)}</i>
      {AGENT_ROLE_LABELS[role] ?? role}
    </span>
  );
}
