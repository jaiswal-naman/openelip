import styles from "./header.module.css";

/**
 * The Guardian's checks as a segmented meter (design .segs.ck): one cell per check kind, green when it passed and red when it
 * did not. The counts come from the flight recorder's verdicts; the accessible name holds the numbers.
 */
export function ChecksMeter({ passed, total }: { passed: number; total: number }) {
  if (total <= 0) return null;
  return (
    <span role="img" aria-label={`${passed} of ${total} checks passed`} className={styles.checks}>
      {Array.from({ length: total }, (_, index) => (
        <i key={index} data-state={index < passed ? "on" : "no"} />
      ))}
    </span>
  );
}

/** The spent share of the campaign's budget as a thin bar (design .mtr), with the numbers in its accessible name. */
export function BudgetBar({ spent, budget }: { spent: number; budget: number }) {
  const share = budget > 0 ? Math.max(0, Math.min(1, spent / budget)) : 0;
  return (
    <span role="img" aria-label={`USD ${spent.toFixed(2)} of USD ${budget.toFixed(2)} budget used`} className={styles.budget}>
      <i style={{ width: `${share * 100}%` }} />
    </span>
  );
}
