"use client";

import { useId } from "react";
import { Button as AriaButton } from "react-aria-components";
import { buttonClass } from "@/components/ui/buttonStyles";
import { Cite } from "@/components/ui/Cite";
import { lineButton } from "@/features/match-detail/buttons";
import { CheckIcon, CrossIcon } from "@/features/match-detail/icons";
import { describeFailure } from "@/lib/api/problems";
import { wordDiff } from "@/lib/wordDiff";
import type { EditDecision, EditView } from "./queries";
import styles from "./tailor.module.css";

const SECTION_LABELS: Record<string, string> = {
  experience: "Experience",
  skills: "Skills",
  education: "Education",
  certifications: "Certifications",
  projects: "Projects",
};

const DECISION_LABELS: Record<string, string> = { pending: "Not decided yet", approved: "Approved", rejected: "Rejected" };
const DECISION_NOTES: Record<string, string> = { pending: "Not decided yet", approved: "Used in your export", rejected: "Left out of your export" };
const WHY: Record<string, string> = {
  reorder: "Reordered to match the job's emphasis. No new skills.",
  rephrase: "Reworded from your record.",
  remove: "Removed from this version.",
  add_from_fact: "Added from your record.",
};

/** The text with removed words struck through and added words underlined; the words themselves say which, for a screen reader. */
function Marked({ before, after, side }: { before: string; after: string; side: "before" | "after" }) {
  const runs = wordDiff(before, after);
  return (
    <p className={styles.diff}>
      {runs.map((run, index) => {
        if (run.kind === "equal") return <span key={index}>{run.text} </span>;
        if (run.kind === "removed") {
          return side === "after" ? null : (
            <del key={index} className={styles.removed}>
              <span className="sr-only">Removed: </span>
              {run.text}{" "}
            </del>
          );
        }
        return side === "before" ? null : (
          <ins key={index} className={styles.added}>
            <span className="sr-only">Added: </span>
            {run.text}{" "}
          </ins>
        );
      })}
    </p>
  );
}

/** What the edit changes: the new order as numbered lines (skills as numbered chips), or the words before and after. */
function Change({ edit }: { edit: EditView }) {
  if (edit.op === "reorder") {
    const lines = edit.after_text.split("\n").filter((line) => line.trim() !== "");
    return (
      <ol className={edit.section === "skills" ? styles.sk : styles.ol}>
        {lines.map((line, index) => (
          <li key={index}>
            <span aria-hidden="true">{index + 1}</span>
            {line}
          </li>
        ))}
      </ol>
    );
  }
  return (
    <div className={styles.sides}>
      {edit.before_text !== "" && (
        <div className={styles.side}>
          <p className={styles.sideHead}>
            <span className={styles.letter} aria-hidden="true">
              A
            </span>
            Before
          </p>
          <Marked before={edit.before_text} after={edit.after_text} side="before" />
        </div>
      )}
      {edit.after_text !== "" && (
        <div className={styles.side}>
          <p className={styles.sideHead}>
            <span className={styles.letter} aria-hidden="true">
              B
            </span>
            After
          </p>
          <Marked before={edit.before_text} after={edit.after_text} side="after" />
        </div>
      )}
    </div>
  );
}

/**
 * One verified edit as a card (design 05-tailor-resume `.edit`): its number and section, what changes, the facts it rests on,
 * and the person's decision. An edit is decided once (the API refuses a second decision), so after Approve or Reject both
 * buttons stay as they are and the chosen one stays pressed. Discarded edits never reach this.
 */
export function EditCard({
  edit,
  onDecide,
  error,
  isPending = false,
  delay = 0,
}: {
  edit: EditView;
  onDecide: (decision: EditDecision) => void;
  error: unknown;
  isPending?: boolean;
  delay?: number;
}) {
  const labelId = useId();
  const decided = edit.decision !== "pending";
  const no = String(edit.ordinal).padStart(2, "0");
  const section = SECTION_LABELS[edit.section] ?? edit.section;
  const tone = edit.decision === "approved" ? "ok" : edit.decision === "rejected" ? "bad" : undefined;
  return (
    <li className={`${styles.edit} rise`} data-op={edit.op} style={{ ["--rise-delay" as string]: `${delay}ms` }} aria-label={`Edit ${no}, ${section}`}>
      <div className={styles.eh}>
        <span className={styles.num} aria-hidden="true">
          {no}
        </span>
        <span className={styles.sec}>{section}</span>
        <span className={styles.status} data-tone={tone}>
          {DECISION_LABELS[edit.decision] ?? edit.decision}
        </span>
      </div>
      <p className={styles.whyLine}>{WHY[edit.op] ?? "Changed from your record."}</p>
      <Change edit={edit} />
      {edit.supporting_fact_ids.length > 0 && (
        <p className={styles.sup}>
          Supported by your record:
          {edit.supporting_fact_ids.map((id, index) => (
            <Cite key={id} href="/app/record">
              fact {index + 1}
            </Cite>
          ))}
        </p>
      )}
      <span className={styles.grow} />
      <div className={styles.dec} role="group" aria-labelledby={labelId}>
        <span id={labelId} className={styles.decLabel}>
          Your decision on this edit
        </span>
        <AriaButton
          className={edit.decision === "approved" ? `${buttonClass("secondary", "sm")} ${styles.okBtn}` : lineButton("sm")}
          aria-pressed={edit.decision === "approved"}
          isDisabled={decided}
          onPress={isPending ? undefined : () => onDecide("approved")}
        >
          <CheckIcon />
          Approve
        </AriaButton>
        <AriaButton
          className={edit.decision === "rejected" ? buttonClass("primary", "sm") : lineButton("sm")}
          aria-pressed={edit.decision === "rejected"}
          isDisabled={decided}
          onPress={isPending ? undefined : () => onDecide("rejected")}
        >
          <CrossIcon />
          Reject
        </AriaButton>
        <span role="status" className={styles.st}>
          {isPending ? "Saving your decision" : DECISION_NOTES[edit.decision] ?? edit.decision}
        </span>
      </div>
      {error !== null && error !== undefined && (
        <p role="alert" className={styles.problem}>
          {describeFailure(error)} Your decision was not saved.
        </p>
      )}
    </li>
  );
}
