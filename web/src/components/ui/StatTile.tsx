import type { ReactNode } from "react";
import kit from "./kit.module.css";

export type StatTileProps = {
  label: ReactNode;
  /** The number. It must come from a record the app holds (FRONTEND_UI: numbers come from records); "…" while loading. */
  value: ReactNode;
  /** A small muted line under the number. */
  small?: ReactNode;
};

/** A stat tile (design .stat): a label, a large light number and a small line. Put several in <StatTiles>. */
export function StatTile({ label, value, small }: StatTileProps) {
  return (
    <div className={kit.stat}>
      <dt className={kit.statLabel}>{label}</dt>
      <dd className={kit.statValue}>{value}</dd>
      {small && <dd className={kit.statSmall}>{small}</dd>}
    </div>
  );
}

/** The grid of stat tiles (design .stats), a description list so each label names its number. */
export function StatTiles({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <dl className={kit.stats} aria-label={label}>
      {children}
    </dl>
  );
}
