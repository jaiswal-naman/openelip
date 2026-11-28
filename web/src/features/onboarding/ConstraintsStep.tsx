"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Form } from "react-aria-components";
import { ArrowRightGlyph, CheckGlyph } from "@/components/icons/design";
import { SegmentMeter } from "@/components/charts/SegmentMeter";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { ErrorState } from "@/components/ui/States";
import { Tag } from "@/components/ui/Tag";
import { TextField } from "@/components/ui/TextField";
import { savePreference, saveConstraint, recordQuery, type RecordConstraint, useRecordWrite } from "@/features/record/api";
import {
  ARRANGEMENTS,
  CONSTRAINT_ORDER,
  type ConstraintKind,
  type Draft,
  draftFromTyped,
  EMPLOYMENT_TYPES,
  emptyDraft,
  type Problem,
  SENIORITIES,
  toBody,
} from "@/features/record/constraints";
import { CheckGroup, CountryPicker, LinesField, SelectField } from "@/features/record/formFields";
import { constraintKindLabel, NOT_GUARANTEED_NOTICE, PROTECTED_NOTICE, writeProblemText } from "@/features/record/labels";
import { useApi } from "@/lib/api/context";
import { problemOf } from "@/lib/api/problems";
import { useViewer } from "@/lib/viewer";
import { ShieldPlainGlyph } from "./glyphs";
import styles from "./steps.module.css";

const TOTAL = CONSTRAINT_ORDER.length;
const PERIODS = [
  { value: "year", label: "a year" },
  { value: "month", label: "a month" },
];

/**
 * Onboarding step 5 (design 00-onboarding-05-constraints): the seven hard constraints as rows, how many are enforced, and per
 * row Set or Edit. Setting one asks for its typed value, reads it back in a plain sentence ("Read it back"), and only Confirm
 * saves exactly that sentence with the value (REC-03). A row left alone says "Not set (not enforced)". Nothing calls a model.
 */
export function ConstraintsStep() {
  const api = useApi();
  const record = useQuery(recordQuery(api));
  const [open, setOpen] = useState<ConstraintKind | null>(null);
  const [asPreference, setAsPreference] = useState<Partial<Record<ConstraintKind, true>>>({});

  if (record.isError) return <ErrorState what="Could not load your constraints." error={record.error} onRetry={() => void record.refetch()} />;
  if (!record.data) {
    return (
      <p role="status" className="muted">
        Loading your constraints.
      </p>
    );
  }

  const saved = new Map<string, RecordConstraint>(record.data.constraints.map((constraint) => [constraint.kind, constraint]));
  const enforced = CONSTRAINT_ORDER.filter((kind) => saved.has(kind)).length;

  return (
    <Panel
      title="Rules the agent enforces"
      sub="Set what matters; leave the rest unset"
      className={styles.cpanel}
      aside={
        <div className={styles.meter}>
          <SegmentMeter met={enforced} total={TOTAL} label={`${enforced} of ${TOTAL} constraints enforced`} className={styles.segs} />
          <span className={styles.meterValue} aria-hidden="true">
            {enforced}
            <em> of {TOTAL} enforced</em>
          </span>
        </div>
      }
    >
      <ul className={styles.rows}>
        {CONSTRAINT_ORDER.map((kind) => {
          const constraint = saved.get(kind);
          const name = constraintKindLabel(kind);
          const editing = open === kind;
          return (
            <li key={kind} className={styles.crow}>
              <div className={styles.cline}>
                <div className={styles.cname}>
                  <span className={styles.cico}>
                    <ShieldPlainGlyph size={14} />
                  </span>
                  <h3 className={styles.cnameText}>{name}</h3>
                </div>
                {constraint ? (
                  <span className={`${styles.cval} ${styles.cvalSet}`}>{constraint.statement}</span>
                ) : asPreference[kind] ? (
                  <span className={styles.cval}>Saved as a preference instead. {NOT_GUARANTEED_NOTICE}</span>
                ) : (
                  <span className={styles.cval}>Not set (not enforced)</span>
                )}
                <span className={styles.cact}>
                  {constraint && (
                    <Tag tone="ok" icon={<CheckGlyph size={12} />}>
                      Confirmed
                    </Tag>
                  )}
                  {!editing && (
                    <Button size="sm" aria-label={`${constraint ? "Edit" : "Set"} ${name}`} onPress={() => setOpen(kind)}>
                      {constraint ? "Edit" : "Set"}
                    </Button>
                  )}
                </span>
              </div>
              {editing && (
                <ConstraintRowEditor
                  key={kind}
                  kind={kind}
                  initial={constraint ? draftFromTyped(constraint) : emptyDraft()}
                  onDone={(outcome) => {
                    if (outcome === "preference") setAsPreference((current) => ({ ...current, [kind]: true }));
                    setOpen(null);
                  }}
                />
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/**
 * One constraint being set (design `.cedit`): its typed fields with "Read it back" and Cancel, then the read-back sentence
 * with Confirm and Change. A kind the API cannot enforce is offered back as a preference, never saved as a rule (REC-04).
 */
function ConstraintRowEditor({ kind, initial, onDone }: { kind: ConstraintKind; initial: Draft; onDone: (outcome: "constraint" | "preference" | "cancel") => void }) {
  const { locale } = useViewer();
  const [draft, setDraft] = useState(initial);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [phase, setPhase] = useState<"edit" | "review">("edit");
  const save = useRecordWrite(saveConstraint);
  const preference = useRecordWrite(savePreference);
  const set = (change: Partial<Draft>) => setDraft((current) => ({ ...current, ...change }));
  const on = (field: Problem["field"]) => (problem?.field === field ? problem.message : null);
  const built = toBody(kind, draft, locale);
  const refusal = save.isError ? problemOf(save.error) : null;
  const pending = save.isPending || preference.isPending;

  if (phase === "review" && "body" in built) {
    return (
      <div className={styles.cedit}>
        <p className={styles.readback}>
          We will enforce: <q>{built.body.statement}</q>. Is that right?
        </p>
        {refusal?.kind === "constraint_not_enforceable" && (
          <div role="alert" className={styles.alert}>
            <p>This cannot be checked against job postings as a hard rule, so it cannot be guaranteed.</p>
            <Button
              size="sm"
              isPending={preference.isPending}
              onPress={() =>
                preference.mutate(
                  { kind: "untyped_dealbreaker", statement: refusal.preferenceStatement ?? built.body.statement },
                  { onSuccess: () => onDone("preference") },
                )
              }
            >
              Save as a preference instead
            </Button>
          </div>
        )}
        {refusal?.kind === "protected_characteristic" && (
          <p role="alert" className={styles.alert}>
            {PROTECTED_NOTICE}
          </p>
        )}
        {refusal && refusal.kind !== "constraint_not_enforceable" && refusal.kind !== "protected_characteristic" && (
          <p role="alert" className={styles.alert}>
            {writeProblemText(save.error)}
          </p>
        )}
        {preference.isError && (
          <p role="alert" className={styles.alert}>
            {writeProblemText(preference.error)}
          </p>
        )}
        <div className={styles.ceditButtons}>
          <Button variant="primary" isPending={pending} onPress={() => save.mutate(built.body, { onSuccess: () => onDone("constraint") })}>
            <CheckGlyph size={14} />
            Confirm
          </Button>
          <Button
            isDisabled={pending}
            onPress={() => {
              save.reset();
              setPhase("edit");
            }}
          >
            Change
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Form
      validationBehavior="aria"
      className={styles.cedit}
      onSubmit={(event) => {
        event.preventDefault();
        if ("problem" in built) {
          setProblem(built.problem);
          return;
        }
        setProblem(null);
        setPhase("review");
      }}
    >
      <div className={styles.ceditFields}>
        {(kind === "location" || kind === "work_authorization") && (
          <CountryPicker
            label={kind === "location" ? "Countries you want jobs in" : "Countries you are allowed to work in"}
            value={draft.countryCodes}
            onChange={(countryCodes) => set({ countryCodes })}
            error={on("country")}
          />
        )}
        {kind === "location" && (
          <LinesField label="Cities (optional)" description="One per line. Leave empty for the whole country." value={draft.cities} onChange={(cities) => set({ cities })} />
        )}
        {kind === "remote_policy" && (
          <CheckGroup legend="Ways of working you accept" options={ARRANGEMENTS} value={draft.arrangements} onChange={(arrangements) => set({ arrangements })} error={on("choice")} />
        )}
        {kind === "employment_type" && (
          <CheckGroup
            legend="Types of employment you accept"
            options={EMPLOYMENT_TYPES}
            value={draft.employmentTypes}
            onChange={(employmentTypes) => set({ employmentTypes })}
            error={on("choice")}
          />
        )}
        {kind === "seniority" && (
          <CheckGroup legend="Levels you accept" options={SENIORITIES} value={draft.seniorities} onChange={(seniorities) => set({ seniorities })} error={on("choice")} />
        )}
        {kind === "excluded_company" && (
          <LinesField
            label="Companies you never want to see"
            description="One company per line."
            value={draft.companies}
            onChange={(companies) => set({ companies })}
            error={on("companies")}
          />
        )}
        {kind === "salary_floor" && (
          <div className={styles.pair}>
            <TextField label="Amount" inputMode="numeric" value={draft.amount} onChange={(amount) => set({ amount })} error={on("amount")} />
            <TextField label="Currency" description="Three letters, for example INR" maxLength={3} value={draft.currency} onChange={(currency) => set({ currency })} error={on("currency")} />
            <SelectField label="Period" value={draft.period} options={PERIODS} onChange={(period) => set({ period: period === "month" ? "month" : "year" })} />
          </div>
        )}
      </div>
      <div className={styles.ceditButtons}>
        <Button type="submit" variant="primary">
          <ArrowRightGlyph size={14} />
          Read it back
        </Button>
        <Button onPress={() => onDone("cancel")}>Cancel</Button>
      </div>
    </Form>
  );
}
