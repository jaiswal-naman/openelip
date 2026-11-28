import { VERDICT_LABELS } from "@/lib/labels";
import { QuestionIcon } from "./icons";
import { type Verdict, VERDICT_KEY } from "./model";
import styles from "./matchDetail.module.css";

/** A requirement's verdict as a tag (design `.tag.i` met, `.tag.a` partly met, `.tag.x` no evidence; red for not met). */
export function VerdictTag({ verdict }: { verdict: Verdict }) {
  return (
    <span className={styles.vtag} data-v={VERDICT_KEY[verdict]}>
      {verdict === "no_evidence" && <QuestionIcon />}
      {VERDICT_LABELS[verdict]}
    </span>
  );
}
