import styles from "./charts.module.css";

export type Bar = { label: string; value: number };

/**
 * A small bar chart (design .bars / .bcol): one column per value, scaled to the largest, its label underneath. role="img"
 * with every value in the name; the labels are drawn but hidden from screen readers so nothing is read twice.
 */
export function BarChart({ bars, label, height = 96, unit = "" }: { bars: Bar[]; label: string; height?: number; unit?: string }) {
  const max = Math.max(0, ...bars.map((bar) => bar.value));
  return (
    <div role="img" aria-label={`${label}: ${bars.map((bar) => `${bar.label} ${bar.value}${unit}`).join(", ")}`} className={styles.bars} style={{ height }}>
      {bars.map((bar) => (
        <div key={bar.label} className={styles.bar} aria-hidden="true">
          <i style={{ height: max > 0 ? `${(bar.value / max) * 100}%` : 0 }} />
          <span>{bar.label}</span>
        </div>
      ))}
    </div>
  );
}
