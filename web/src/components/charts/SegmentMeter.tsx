import type { CSSProperties } from "react";
import styles from "./charts.module.css";

export type SegmentMeterProps = {
  /** How many are met (filled cells). */
  met: number;
  /** How many there are (cells). */
  total: number;
  /** The accessible name; default "{met} of {total} required items met". */
  label?: string;
  className?: string;
  style?: CSSProperties;
};

/**
 * A segmented meter (design .segs): one cell per item, the met ones filled with the accent gradient (silver in dark).
 * Real counts only; with a total of 0 it draws nothing.
 */
export function SegmentMeter({ met, total, label, className, style }: SegmentMeterProps) {
  if (total <= 0) return null;
  const filled = Math.max(0, Math.min(met, total));
  return (
    <span role="img" aria-label={label ?? `${filled} of ${total} required items met`} className={`${styles.meter} ${className ?? ""}`} style={style}>
      {Array.from({ length: total }, (_, index) => (
        <i key={index} data-on={index < filled || undefined} />
      ))}
    </span>
  );
}
