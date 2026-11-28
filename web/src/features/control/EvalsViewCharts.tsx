import type { Scoreboard } from "@/lib/api/types";
import styles from "./evals.module.css";

type SuiteResult = NonNullable<Scoreboard["suites"][number]["result"]>;

const R = 34;
const C = 2 * Math.PI * R;
const GAP = 2;

/**
 * The coverage ring of the evals screen (design 24-evals .cov): one arc per suite (or persona), filled for each that has a
 * stored result. It counts records, nothing else; role="img" carries the numbers.
 */
export function CoverageRing({ filled, total, label }: { filled: number; total: number; label: string }) {
  const seg = total > 0 ? C / total : C;
  return (
    <svg viewBox="0 0 96 96" width="120" height="120" role="img" aria-label={label} className={styles.ring}>
      <g transform="rotate(-90 48 48)">
        {Array.from({ length: Math.max(total, 1) }, (_, index) => (
          <circle
            key={index}
            r={R}
            cx="48"
            cy="48"
            fill="none"
            strokeWidth="8"
            className={index < filled ? styles.ringOn : styles.ringTrack}
            strokeDasharray={`${Math.max(seg - (total > 1 ? GAP : 0), 0.5)} ${C}`}
            strokeDashoffset={-index * seg}
          />
        ))}
      </g>
      <text x="48" y="50" textAnchor="middle" fontSize="22" fontWeight="500" className={styles.ringN}>
        {filled}
      </text>
      <text x="48" y="63" textAnchor="middle" fontSize="8" className={styles.ringS}>
        of {total}
      </text>
    </svg>
  );
}

export type HistoryPoint = { id: string; label: string; value: number; shown: string; replay: boolean };

/**
 * One suite's results as points: the stored score, or else the share of cases passed, both as the run recorded them. A run
 * with neither is left out and counted by the caller. Oldest first, so time runs left to right.
 */
export function historyPoints(results: SuiteResult[], dateLabel: (iso: string) => string): HistoryPoint[] {
  return results
    .flatMap((result): HistoryPoint[] => {
      const replay = result.mode === "replay";
      if (result.score !== null) return [{ id: result.run_id, label: dateLabel(result.finished_at), value: result.score, shown: `score ${result.score.toFixed(3)}`, replay }];
      if (result.n !== null && result.passed !== null && result.n > 0)
        return [{ id: result.run_id, label: dateLabel(result.finished_at), value: result.passed / result.n, shown: `${result.passed} of ${result.n} cases passed`, replay }];
      return [];
    })
    .reverse();
}

/**
 * A suite's history as small columns (design .bars), scaled to the larger of 1 and the highest value. A replay run is a
 * wiring check, so its column is grey and the name says "replay". Every value is in the accessible name.
 */
export function HistoryChart({ points, suite }: { points: HistoryPoint[]; suite: string }) {
  const max = Math.max(1, ...points.map((point) => point.value));
  const label = `${suite} over time: ${points.map((point) => `${point.label} ${point.shown}${point.replay ? " (replay)" : ""}`).join(", ")}`;
  return (
    <div role="img" aria-label={label} className={styles.hist}>
      {points.map((point) => (
        <div key={point.id} className={styles.col} aria-hidden="true" title={`${point.label}: ${point.shown}${point.replay ? ", replay" : ""}`}>
          <i style={{ height: `${(point.value / max) * 100}%` }} data-replay={point.replay || undefined} />
        </div>
      ))}
    </div>
  );
}
