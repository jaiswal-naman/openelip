"use client";

import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { Form } from "react-aria-components";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { ErrorState } from "@/components/ui/States";
import { Tag, type TagTone } from "@/components/ui/Tag";
import { TextField } from "@/components/ui/TextField";
import { changePreference, type NewConstraint, type RecordPreference, recordQuery, removePreference, savePreference, useRecordWrite } from "@/features/record/api";
import { CONSTRAINT_ORDER, type ConstraintKind, draftFromTyped } from "@/features/record/constraints";
import { ConstraintEditor } from "@/features/record/ConstraintEditor";
import { NOT_GUARANTEED_NOTICE, PROTECTED_NOTICE, writeProblemText } from "@/features/record/labels";
import { StatementEditor } from "@/features/record/StatementEditor";
import { useApi } from "@/lib/api/context";
import { problemOf } from "@/lib/api/problems";
import { PlusGlyph, RankGlyph, ShieldPlainGlyph } from "./glyphs";
import styles from "./steps.module.css";

type Strength = "like" | "avoid" | "dealbreaker";
/** The design's three choices on the API's −3..3 scale: like +2, avoid −2, and a dealbreaker no job field can check. */
const STRENGTHS: { value: Strength; label: string }[] = [
  { value: "like", label: "I would like this" },
  { value: "avoid", label: "I would rather avoid this" },
  { value: "dealbreaker", label: "This is a dealbreaker" },
];
const WEIGHT: Record<Exclude<Strength, "dealbreaker">, number> = { like: 2, avoid: -2 };

function strengthOf(preference: RecordPreference): Strength {
  if (preference.kind === "untyped_dealbreaker" || preference.weight <= -3) return "dealbreaker";
  return preference.weight < 0 ? "avoid" : "like";
}
const TAG: Record<Strength, { label: string; tone: TagTone }> = {
  like: { label: "Would like", tone: "ok" },
  avoid: { label: "Would rather avoid", tone: "accent" },
  dealbreaker: { label: "Dealbreaker", tone: "bad" },
};

type Offer = { said: string; kind: ConstraintKind; suggestion: NewConstraint };
const isKind = (kind: string): kind is ConstraintKind => (CONSTRAINT_ORDER as readonly string[]).includes(kind);

/**
 * Onboarding step 6 (design 00-onboarding-06-preferences): "Constraints hide / Preferences rank", then the add form (free
 * text and how much it matters) beside the saved list. A dealbreaker no job field can check is saved as a preference and
 * says so; if it fits a hard constraint the person may make it one (REC-04). A protected characteristic is refused by the
 * API and not kept: the field is emptied and nothing is sent again (REC-07).
 */
export function PreferencesStep() {
  const api = useApi();
  const record = useQuery(recordQuery(api));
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
  const groupLabel = useId();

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
        setStrength("like");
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

  const preferences = record.data?.preferences ?? [];
  const failure = save.isError && problemOf(save.error).kind !== "protected_characteristic" ? save.error : (change.error ?? remove.error);
  const count = preferences.length;

  return (
    <div className={styles.prefs}>
      <div className={styles.versus}>
        <div className={styles.vcard}>
          <span className={styles.vico}>
            <ShieldPlainGlyph size={15} />
          </span>
          <div>
            <b>Constraints hide</b>
            <small>Enforced in code. A job that breaks one is never shown.</small>
          </div>
        </div>
        <div className={`${styles.vcard} ${styles.vcardOn}`}>
          <span className={styles.vico}>
            <RankGlyph size={15} />
          </span>
          <div>
            <b>Preferences rank</b>
            <small>Used to order jobs, never to hide them.</small>
          </div>
        </div>
      </div>

      <div className={styles.cols}>
        <Panel title="Add a preference" sub="Ranked, never used to hide a job" delay={60}>
          <Form
            validationBehavior="aria"
            className={styles.addForm}
            onSubmit={(event) => {
              event.preventDefault();
              add();
            }}
          >
            <TextField
              label="A preference, or something you will not accept"
              description="For example: small teams, or no heavy travel."
              value={text}
              onChange={setText}
              error={emptyMessage}
            />
            <div className={styles.wgrp}>
              <span id={groupLabel} className={styles.wlabel}>
                How much does it matter?
              </span>
              <div className={styles.wopts} role="radiogroup" aria-labelledby={groupLabel}>
                {STRENGTHS.map((option) => (
                  <label key={option.value} className={styles.wopt} data-on={strength === option.value || undefined}>
                    <input
                      type="radio"
                      name="strength"
                      className="sr-only"
                      value={option.value}
                      checked={strength === option.value}
                      onChange={() => setStrength(option.value)}
                    />
                    <i className={styles.wdot} data-strength={option.value} aria-hidden="true" />
                    {option.label}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <Button type="submit" variant="primary" isPending={save.isPending}>
                <PlusGlyph size={14} />
                Add
              </Button>
            </div>
            {notKept && (
              <p role="alert" className={styles.alert}>
                {PROTECTED_NOTICE}
              </p>
            )}
            {failure !== null && failure !== undefined && (
              <p role="alert" className={styles.alert}>
                {writeProblemText(failure)}
              </p>
            )}
          </Form>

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
        </Panel>

        <Panel title="Saved preferences" sub={count === 1 ? "1 preference, used for ranking" : `${count} preferences, used for ranking`} delay={110}>
          {record.isError ? (
            <ErrorState what="Could not load your preferences." error={record.error} onRetry={() => void record.refetch()} />
          ) : !record.data ? (
            <p role="status" className="muted">
              Loading your preferences.
            </p>
          ) : count === 0 ? (
            <p className={styles.empty}>No preferences yet. Jobs will be ranked on fit alone.</p>
          ) : (
            <ul className={styles.plist} aria-label="Your preferences">
              {preferences.map((preference) => {
                const tag = TAG[strengthOf(preference)];
                return (
                  <li key={preference.id} className={styles.prow}>
                    {editing === preference.id ? (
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
                    ) : (
                      <>
                        <div className={styles.pgrow}>
                          <b>{preference.statement}</b>
                          {preference.notice === "not_guaranteed" && <small>{NOT_GUARANTEED_NOTICE}</small>}
                        </div>
                        <Tag tone={tag.tone}>{tag.label}</Tag>
                        <Button size="sm" aria-label={`Edit ${preference.statement}`} onPress={() => setEditing(preference.id)}>
                          Edit
                        </Button>
                        <Button size="sm" isDisabled={remove.isPending} aria-label={`Remove ${preference.statement}`} onPress={() => remove.mutate(preference.id)}>
                          Remove
                        </Button>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
