import { type ChartTone, listParts, toneColor } from "./tones";
import styles from "./charts.module.css";

export type DonutSlice = { label: string; value: number; tone: ChartTone | string };

export type DonutProps = {
  slices: DonutSlice[];
  /** What the number in the middle counts ("screened out"). */
  caption: string;
  /** The accessible name before the parts; default "{total} {caption}". */
  label?: string;
  size?: number;
};

const R = 34;
const C = 2 * Math.PI * R;
const GAP = 2; // a hairline of page between slices, as drawn in the design

/**
 * A donut of real counts (design .donut): one arc per slice, the total in the middle. Slices with 0 are left out; with no
 * total it draws an empty ring with 0. role="img" names every number.
 */
export function Donut({ slices, caption, label, size = 132 }: DonutProps) {
  const shown = slices.filter((slice) => slice.value > 0);
  const total = shown.reduce((sum, slice) => sum + slice.value, 0);
  const arcs = shown.map((slice, index) => {
    const before = shown.slice(0, index).reduce((sum, earlier) => sum + earlier.value, 0);
    const length = (slice.value / total) * C;
    const drawn = shown.length > 1 ? Math.max(length - GAP, 0.5) : length;
    return { key: slice.label, color: toneColor(slice.tone), dash: `${drawn} ${C - drawn}`, offset: -(before / total) * C };
  });
  const shownTotal = total.toLocaleString("en-US");
  // 22 fits three digits inside the ring; longer totals step down so "9,297" never touches it
  const valueSize = shownTotal.length <= 3 ? 22 : shownTotal.length === 4 ? 19 : shownTotal.length === 5 ? 16 : 13;
  const name = `${label ?? `${total} ${caption}`}${shown.length > 0 ? `: ${listParts(shown)}` : ""}`;
  return (
    <svg viewBox="0 0 96 96" width={size} height={size} role="img" aria-label={name} className={styles.donut}>
      <g transform="rotate(-90 48 48)">
        {total === 0 && <circle r={R} cx="48" cy="48" fill="none" strokeWidth="9" className={styles.donutTrack} />}
        {arcs.map((arc) => (
          <circle key={arc.key} r={R} cx="48" cy="48" fill="none" strokeWidth="9" strokeDasharray={arc.dash} strokeDashoffset={arc.offset} style={{ stroke: arc.color }} />
        ))}
      </g>
      <text x="48" y="48" textAnchor="middle" fontSize={valueSize} fontWeight="500" className={styles.donutValue}>
        {shownTotal}
      </text>
      <text x="48" y="61" textAnchor="middle" fontSize="7.5" className={styles.donutCaption}>
        {caption}
      </text>
    </svg>
  );
}
