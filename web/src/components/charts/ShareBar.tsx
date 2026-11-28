import { type ChartTone, listParts, toneColor } from "./tones";
import styles from "./charts.module.css";

export type SharePart = { label: string; value: number; tone: ChartTone | string };

/** A stacked share bar (design: "Where the cost goes"): each part's width is its share of the total. role="img" names them. */
export function ShareBar({ parts, label, height }: { parts: SharePart[]; label: string; height?: number }) {
  const shown = parts.filter((part) => part.value > 0);
  const total = shown.reduce((sum, part) => sum + part.value, 0);
  return (
    <span role="img" aria-label={shown.length > 0 ? `${label}: ${listParts(shown)}` : `${label}: none`} className={styles.share} style={{ height }}>
      {shown.map((part) => (
        <i key={part.label} style={{ width: `${(part.value / total) * 100}%`, background: toneColor(part.tone) }} />
      ))}
    </span>
  );
}
