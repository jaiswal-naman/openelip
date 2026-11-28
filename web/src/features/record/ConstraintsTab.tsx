"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { Tag } from "@/components/ui/Tag";
import { removeConstraint, type RecordConstraint, useRecordWrite } from "./api";
import { CONSTRAINT_ORDER, type ConstraintKind, draftFromTyped, emptyDraft } from "./constraints";
import { ConstraintEditor } from "./ConstraintEditor";
import { TickGlyph } from "./glyphs";
import { constraintKindLabel, NOT_GUARANTEED_NOTICE, writeProblemText } from "./labels";
import styles from "./recordPage.module.css";

/**
 * The Constraints tab: the seven hard constraints as a grid of cards, enforced in code (REC-03). A card without a value
 * reads "Not set (not enforced)" and says so rather than meaning "any". Set or Edit opens the same typed editor as the
 * intake across the whole row; it reads the value back before saving and says what changes from tomorrow's run.
 */
export function ConstraintsTab({ constraints }: { constraints: RecordConstraint[] }) {
  const remove = useRecordWrite(removeConstraint);
  const [open, setOpen] = useState<ConstraintKind | null>(null);
  const [asPreference, setAsPreference] = useState<Partial<Record<ConstraintKind, true>>>({});
  const saved = new Map<string, RecordConstraint>(constraints.map((constraint) => [constraint.kind, constraint]));
  const set = CONSTRAINT_ORDER.filter((kind) => saved.has(kind)).length;

  return (
    <Panel title="Hard constraints" sub="Enforced in code" aside={<Tag>{`${set} of ${CONSTRAINT_ORDER.length} set`}</Tag>}>
      <ul className={styles.cgrid}>
        {CONSTRAINT_ORDER.map((kind) => {
          const constraint = saved.get(kind);
          const label = constraintKindLabel(kind).toLowerCase();
          return (
            <li key={kind} className={styles.cc} data-set={constraint ? true : undefined} data-open={open === kind || undefined}>
              <span className={styles.ct}>
                <h3>{constraintKindLabel(kind)}</h3>
                {constraint && (
                  <Tag tone="ok" icon={<TickGlyph />}>
                    Confirmed
                  </Tag>
                )}
              </span>
              {open === kind ? (
                <ConstraintEditor key={kind} kind={kind} mode="record" initial={constraint ? draftFromTyped(constraint) : emptyDraft()} onSaved={(outcome) => {
                    if (outcome === "preference") setAsPreference((current) => ({ ...current, [kind]: true }));
                    setOpen(null);
                  }} onLeave={() => setOpen(null)} />
              ) : (
                <>
                  {constraint ? (
                    <p className={styles.cv}>{constraint.statement}</p>
                  ) : asPreference[kind] ? (
                    <p className={styles.cv}>Saved as a preference instead. {NOT_GUARANTEED_NOTICE}</p>
                  ) : (
                    <p className={styles.cv} data-off>
                      Not set (not enforced)
                    </p>
                  )}
                  <span className={styles.cacts}>
                    <Button size="sm" aria-label={`${constraint ? "Edit" : "Set"} ${label}`} onPress={() => setOpen(kind)}>
                      {constraint ? "Edit" : "Set"}
                    </Button>
                    {constraint && (
                      <Button size="sm" isDisabled={remove.isPending} aria-label={`Remove ${label}`} onPress={() => remove.mutate(constraint.id)}>
                        Remove
                      </Button>
                    )}
                  </span>
                </>
              )}
            </li>
          );
        })}
      </ul>
      {remove.isError && (
        <p role="alert" className={styles.problem}>
          {writeProblemText(remove.error)}
        </p>
      )}
    </Panel>
  );
}
