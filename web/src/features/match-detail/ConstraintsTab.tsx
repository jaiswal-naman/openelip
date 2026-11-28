import Link from "next/link";
import { ProgressRing } from "@/components/charts/ProgressRing";
import kit from "@/components/ui/kit.module.css";
import { Panel } from "@/components/ui/Panel";
import type { ConstraintCheck } from "@/features/matches/queries";
import { CONSTRAINT_KIND_LABELS, CONSTRAINT_STATE_LABELS } from "@/lib/labels";
import { ArrowIcon, CheckIcon, QuestionIcon } from "./icons";
import { constraintCounts } from "./model";
import styles from "./matchDetail.module.css";

const EDIT_HREF = "/app/record?tab=constraints";

/**
 * Each hard constraint the person set, and whether this job meets it (design 04-match-detail, Constraints; FRONTEND_UI 3.4).
 * A job that breaks one never reaches this page, so the answer is "Satisfied" or, when the posting does not state the
 * field, "Not stated (unverified)": an unknown value passes a constraint and is shown as unknown, never as a tick.
 */
export function ConstraintsTab({ checks }: { checks: ConstraintCheck[] }) {
  const { verified, total } = constraintCounts(checks);
  const unstated = checks.filter((check) => check.state === "not_stated");
  const edit = (
    <Link href={EDIT_HREF} className={kit.panelLink}>
      Edit constraints <ArrowIcon />
    </Link>
  );
  if (total === 0) {
    return (
      <Panel title="Your hard constraints" sub="Checked against what the posting states" aside={edit}>
        <p className={styles.note}>You have not set a hard constraint. Not set (not enforced).</p>
      </Panel>
    );
  }
  return (
    <div className={styles.cgrid}>
      <Panel title="Your hard constraints" sub="Checked against what the posting states" aside={edit}>
        <div className={kit.tableWrap}>
          <table className={kit.table}>
            <caption className="sr-only">Your hard constraints and whether this job meets them</caption>
            <thead>
              <tr>
                <th scope="col">Constraint</th>
                <th scope="col">What you set</th>
                <th scope="col">This job</th>
              </tr>
            </thead>
            <tbody>
              {checks.map((check) => (
                <tr key={check.kind}>
                  <th scope="row" className={styles.rowHead}>
                    {CONSTRAINT_KIND_LABELS[check.kind]}
                  </th>
                  <td>{check.statement}</td>
                  <td>
                    <span className={styles.vtag} data-v={check.state === "satisfied" ? "ok" : "none"}>
                      {check.state === "satisfied" ? <CheckIcon /> : <QuestionIcon />}
                      {CONSTRAINT_STATE_LABELS[check.state]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <section className={`${kit.panel} ${styles.ringPanel}`} aria-label="Constraints verified">
        <div className={styles.ring}>
          <ProgressRing value={verified} total={total} size={44} label={`Constraints verified: ${verified} of ${total}`} />
          <div>
            <small>Constraints verified</small>
            <b>
              {verified} of {total}
            </b>
          </div>
        </div>
        <p className={styles.note}>
          {unstated.length === 0
            ? "The posting states every field your constraints cover, and this job meets each one."
            : `The posting does not state ${unstated.map((check) => CONSTRAINT_KIND_LABELS[check.kind].toLowerCase()).join(", ")}, so ${
                unstated.length === 1 ? "this constraint stays" : "these constraints stay"
              } unverified.`}
        </p>
      </section>
    </div>
  );
}
