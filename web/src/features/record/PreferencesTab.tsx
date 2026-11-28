"use client";

import { useState } from "react";
import { Form } from "react-aria-components";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { TextField } from "@/components/ui/TextField";
import { problemOf } from "@/lib/api/problems";
import { changePreference, type NewConstraint, type RecordPreference, removePreference, savePreference, useRecordWrite } from "./api";
import { CONSTRAINT_ORDER, type ConstraintKind, draftFromTyped } from "./constraints";
import { ConstraintEditor } from "./ConstraintEditor";
import { PencilGlyph, PlusGlyph, TrashGlyph } from "./glyphs";
import { NOT_GUARANTEED_NOTICE, PROTECTED_NOTICE, writeProblemText } from "./labels";
import styles from "./recordPage.module.css";
import { StatementEditor } from "./StatementEditor";

type Strength = "like" | "avoid" | "dealbreaker";
const STRENGTHS: { value: Strength; label: string }[] = [
  { value: "like", label: "I would like this" },
  { value: "avoid", label: "I would rather avoid this" },
  { value: "dealbreaker", label: "This is a dealbreaker" },
];
// The API's weight runs from -3 to 3. "Would like" and "would rather avoid" are its middle steps, as in the intake.
const WEIGHT: Record<Exclude<Strength, "dealbreaker">, number> = { like: 2, avoid: -2 };

export function weightLabel(preference: RecordPreference): string {
  if (preference.kind === "untyped_dealbreaker" || preference.weight <= -3) return "Dealbreaker";
  return preference.weight < 0 ? "Would rather avoid" : "Would like";
}

type Offer = { said: string; kind: ConstraintKind; suggestion: NewConstraint };
const isKind = (kind: string): kind is ConstraintKind => (CONSTRAINT_ORDER as readonly string[]).includes(kind);

/**
 * The Preferences tab (REC-04): a preference in the person's own words and how much it matters on the left, the saved ones
 * on the right. They rank jobs and never hide one. A dealbreaker no job field can check is saved as a preference and says
 * so; if it fits a hard constraint the person may make it one, through the same editor as the intake. A protected
 * characteristic is refused by the API and not kept: the field is emptied and nothing is sent again (REC-07).
 */
export function PreferencesTab({ preferences }: { preferences: RecordPreference[] }) {
  const save = useRecordWrite(savePreference);
  const change = useRecordWrite(changePreference);
  const remove = useRecordWrite(removePreference);
  const [text, setText] = useState("");
  const [strength, setStrength] = useState<Strength>("like");
  const [emptyMessage, setEmptyMessage] = useState<string | null>(null);
  const [notKept, setNotKept] = useState(false);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [making, setMaking] = useState(false);
  const [made, setMade] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  function add() {
    const statement = text.trim();
    setNotKept(false);
    setOffer(null);
    setMade(false);
    if (statement === "") {
      setEmptyMessage("Write what you prefer, or what you will not accept.");
      return;
    }
    setEmptyMessage(null);
    const body = strength === "dealbreaker" ? { kind: "untyped_dealbreaker" as const, statement } : { kind: "other" as const, statement, weight: WEIGHT[strength] };
    save.mutate(body, {
      onSuccess: ({ preference }) => {
        setText("");
        const suggestion = preference.suggested_constraint;
        if (suggestion && isKind(suggestion.kind)) setOffer({ said: statement, kind: suggestion.kind, suggestion });
      },
      onError: (error) => {
        if (problemOf(error).kind === "protected_characteristic") {
          setText("");
          setNotKept(true);
        }
      },
    });
  }

  const failure = save.isError && problemOf(save.error).kind !== "protected_characteristic" ? save.error : (change.error ?? remove.error);

  return (
    <Panel title="Preferences" sub="Used for ranking, not guaranteed">
      <div className={styles.row2}>
        <Form
          validationBehavior="aria"
          className={styles.prefform}
          aria-label="Add a preference"
          onSubmit={(event) => {
            event.preventDefault();
            add();
          }}
        >
          <TextField label="A preference, or something you will not accept" description="For example: small teams, or no heavy travel." value={text} onChange={setText} error={emptyMessage} />
          <fieldset className={styles.choice}>
            <legend className={styles.fl}>How much does it matter?</legend>
            {STRENGTHS.map((option) => (
              <label key={option.value} className={styles.opt}>
                <input type="radio" name="strength" value={option.value} checked={strength === option.value} onChange={() => setStrength(option.value)} />
                <i aria-hidden="true" />
                {option.label}
              </label>
            ))}
          </fieldset>
          <div>
            <Button type="submit" variant="primary" isPending={save.isPending}>
              <PlusGlyph />
              Add
            </Button>
          </div>
          {notKept && (
            <p role="alert" className={styles.problem}>
              {PROTECTED_NOTICE}
            </p>
          )}
          {failure !== null && failure !== undefined && (
            <p role="alert" className={styles.problem}>
              {writeProblemText(failure)}
            </p>
          )}
          {offer && !made && (
            <div className={styles.offer}>
              <p>Saved. This one can be checked in job data, so it can be a hard constraint instead of only a preference.</p>
              {making ? (
                <ConstraintEditor
                  kind={offer.kind}
                  mode="suggestion"
                  said={offer.said}
                  initial={draftFromTyped(offer.suggestion)}
                  onSaved={() => {
                    setMaking(false);
                    setMade(true);
                  }}
                  onLeave={() => setMaking(false)}
                />
              ) : (
                <div>
                  <Button size="sm" onPress={() => setMaking(true)}>
                    Make this a hard constraint
                  </Button>
                </div>
              )}
            </div>
          )}
          {made && <p role="status">Saved as a hard constraint. It is now enforced; the preference stays in your list until you remove it.</p>}
        </Form>

        {preferences.length === 0 ? (
          <p className={styles.prefEmpty}>
            No preferences yet. They only change the order of your matches.
          </p>
        ) : (
          <ul className={styles.preflist} aria-label="Your preferences">
            {preferences.map((preference) => (
              <li key={preference.id} className={styles.pref}>
                {editing === preference.id ? (
                  <div className={styles.grow}>
                    <StatementEditor
                      label="Your wording"
                      initial={preference.statement}
                      pending={change.isPending}
                      onCancel={() => setEditing(null)}
                      // a preference with no vocabulary keeps its words as its value, as the API does when it is made
                      onSave={(statement) =>
                        change.mutate(
                          { id: preference.id, body: preference.kind === "other" ? { statement, value: statement.toLowerCase().split(/\s+/).join(" ") } : { statement } },
                          { onSuccess: () => setEditing(null) },
                        )
                      }
                    />
                  </div>
                ) : (
                  <>
                    <div className={styles.grow}>
                      <b>{preference.statement}</b>
                      <span className={styles.kind}>{weightLabel(preference)}</span>
                      {preference.notice === "not_guaranteed" && <p>{NOT_GUARANTEED_NOTICE}</p>}
                    </div>
                    <button type="button" className={styles.ib} aria-label={`Edit: ${preference.statement}`} onClick={() => setEditing(preference.id)}>
                      <PencilGlyph />
                    </button>
                    <button type="button" className={`${styles.ib} ${styles.del}`} disabled={remove.isPending} aria-label={`Remove: ${preference.statement}`} onClick={() => remove.mutate(preference.id)}>
                      <TrashGlyph />
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}
