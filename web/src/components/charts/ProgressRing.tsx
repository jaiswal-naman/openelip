import styles from "./charts.module.css";

export type ProgressRingProps = {
  value: number;
  total: number;
  /** The accessible name; default "{value} of {total} done". */
  label?: string;
  size?: number;
  /** Text in the middle; default "{value}/{total}". */
  center?: string;
};

/** A progress ring (design: the Get started "1/2" ring): the done part in the accent, the rest a hairline track. */
export function ProgressRing({ value, total, label, size = 56, center }: ProgressRingProps) {
  const r = 20;
  const c = 2 * Math.PI * r;
  const part = total > 0 ? Math.max(0, Math.min(value / total, 1)) : 0;
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} role="img" aria-label={label ?? `${value} of ${total} done`} className={styles.donut}>
      <circle r={r} cx="24" cy="24" fill="none" strokeWidth="5" className={styles.donutTrack} />
      <circle
        r={r}
        cx="24"
        cy="24"
        fill="none"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={`${part * c} ${c}`}
        transform="rotate(-90 24 24)"
        style={{ stroke: "var(--chart-on-solid)" }}
      />
      <text x="24" y="28" textAnchor="middle" fontSize="11" fontWeight="600" className={styles.donutValue}>
        {center ?? `${value}/${total}`}
      </text>
    </svg>
  );
}
