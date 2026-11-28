import type { ReactNode } from "react";
import styles from "./charts.module.css";

/** The meter's key (design .legend): a filled swatch and an empty one, each with words. Decorative words, so a plain line. */
export function MeterLegend({ on, off }: { on: ReactNode; off: ReactNode }) {
  return (
    <p className={styles.legend}>
      <i className={styles.key} data-on aria-hidden="true" />
      {on}
      <i className={styles.key} aria-hidden="true" />
      {off}
    </p>
  );
}
