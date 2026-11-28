import { Panel } from "@/components/ui/Panel";
import styles from "./desk.module.css";

const DAYS = [1, 2, 3, 4, 5] as const;

/**
 * "When answers are due" (design 20-hiring-roles): the product rule drawn as a strip, from the day a candidate accepts to the
 * fifth business day, counted in the organization's time zone. It shows the rule, not data: the server counts the actual days.
 */
export function AnswerDeadline({ timeZone, delay = 120 }: { timeZone: string; delay?: number }) {
  return (
    <Panel title="When answers are due" sub={`Counted in the organization's time zone: ${timeZone}`} delay={delay}>
      <div className={styles.due}>
        <div className={styles.dueline}>
          <span className={styles.ends}>
            <b>Candidate accepts</b>day 0
          </span>
          <div className={styles.bdays} role="img" aria-label="Answers are due five business days after a candidate accepts">
            {DAYS.map((day) => (
              <span key={day}>
                <i />
                {day}
              </span>
            ))}
          </div>
          <span className={`${styles.ends} ${styles.endsR}`}>
            <b>Answers due</b>business day 5
          </span>
        </div>
        <p className={styles.hint}>Answers are due five business days after a candidate accepts, counted in this time zone.</p>
      </div>
    </Panel>
  );
}
