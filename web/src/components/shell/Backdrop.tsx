import styles from "./backdrop.module.css";

/**
 * The page behind the window: three colour fields that drift and cross-fade, two glows that rise, and grain (design .rs-bg).
 * Dark hides the colour fields and turns the rising glows silver. Decorative only, so it is hidden from assistive technology.
 * The drift is always on, also under reduced motion: the owner's explicit choice (design/DECISIONS.md 2).
 */
export function Backdrop() {
  return (
    <div className={styles.backdrop} aria-hidden="true">
      <i className={`${styles.field} ${styles.g1}`} />
      <i className={`${styles.field} ${styles.g2}`} />
      <i className={`${styles.field} ${styles.g3}`} />
      <i className={`${styles.rise} ${styles.u1}`} />
      <i className={`${styles.rise} ${styles.u2}`} />
      <i className={styles.grain} />
    </div>
  );
}
