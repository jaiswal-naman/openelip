"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { type FormEvent, type ReactNode, useState } from "react";
import { Donut } from "@/components/charts/Donut";
import { toneColor } from "@/components/charts/tones";
import { ArrowRightGlyph, CheckGlyph } from "@/components/icons/design";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Tag } from "@/components/ui/Tag";
import { TextField } from "@/components/ui/TextField";
import { useAiConsent } from "@/features/consent/useAiConsent";
import { type DocumentLine, type FactDecision, type RecordFact, reviewFacts, useRecordWrite } from "@/features/record/api";
import { AiOffNotice } from "@/features/record/AiOffNotice";
import { HiddenTextPanel } from "@/features/record/HiddenTextPanel";
import { factKindLabel, writeProblemText } from "@/features/record/labels";
import { lineLabel } from "@/features/record/lines";
import { useResume } from "@/features/record/useResume";
import { useApi } from "@/lib/api/context";
import {
  allFactsQuery,
  FACT_TABS,
  type FactTab,
  isUnverified,
  kindSlices,
  type ReviewState,
  reviewFactsOf,
  reviewState,
  TAB_LABELS,
  tabNote,
  tabOf,
} from "./facts";
import { ArrowLeftGlyph, CrossGlyph, DoubleCheckGlyph, PageGlyph, PenGlyph } from "./glyphs";
import styles from "./onboarding.module.css";

const ROWS = 7; // fact rows shown before "Show more", so the step fits one screen
const SKILLS = 18; // skill cards shown before "Show more"
const RECORD_HREF = "/app/record";

type Props = {
  documentId: string | null;
  /** The tab in the address (&kind=), or null for the first that still has something to review. */
  tab: FactTab | null;
  /** The address of a tab, so every tab is a link and the back button works. */
  tabHref: (tab: FactTab) => string;
  onUpload: () => void;
  onBack: () => void;
  onContinue: () => void;
};

/**
 * Step 4 (design 00-onboarding-04-facts). The facts read from the resume, by kind, each with the resume line it came from;
 * the person confirms, fixes or rejects each one, and only confirmed facts are used anywhere (REC-02). A fix is a new fact
 * in the person's words with the old one replaced. The rail counts the review and the kinds read, all from the API, and
 * "Confirm all remaining" is one write that leaves out what the code could not check: those are decided one by one.
 */
export function FactsStep({ documentId, tab, tabHref, onUpload, onBack, onContinue }: Props) {
  const api = useApi();
  const ai = useAiConsent();
  const { record, latest, resume } = useResume(documentId);
  const all = useQuery(allFactsQuery(api));
  const review = useRecordWrite(reviewFacts);
  const [fixing, setFixing] = useState<string | null>(null);

  const failed = record.error ?? all.error ?? resume.error;
  if (failed) {
    return (
      <ErrorState
        what="Could not load the facts."
        error={failed}
        onRetry={() => {
          void record.refetch();
          void all.refetch();
          void resume.refetch();
        }}
      />
    );
  }
  if (!record.data || !all.data || (latest !== null && !resume.data)) {
    return (
      <section className={styles.panel} aria-label="Facts to review">
        <p role="status" className="muted">
          Loading the facts.
        </p>
      </section>
    );
  }

  const facts = reviewFactsOf(all.data, latest);
  if (latest === null && facts.length === 0) {
    return (
      <>
        {ai.gate === "ready" || ai.gate === "loading" ? (
          <EmptyState action={<Button onPress={onUpload}>Upload a resume</Button>}>You have not uploaded a resume yet.</EmptyState>
        ) : (
          <>
            <AiOffNotice reason={ai.gate} reviewHref="/onboarding?step=consent" />
            <p>Your resume cannot be read automatically, so there is nothing to check here. You can type your facts on your record page.</p>
          </>
        )}
        <NavRow onBack={onBack} onContinue={onContinue} />
      </>
    );
  }

  const lines = resume.data?.lines ?? undefined;
  const states = facts.map(reviewState);
  const pending = facts.filter((fact) => fact.status === "unconfirmed");
  const readable = pending.filter((fact) => !isUnverified(fact));
  const okCount = states.filter((state) => state === "ok" || state === "fixed").length;
  const noCount = states.filter((state) => state === "no").length;
  const byTab = (key: FactTab) => facts.filter((fact) => tabOf(fact.kind) === key);
  const left = (key: FactTab) => byTab(key).filter((fact) => fact.status === "unconfirmed").length;
  const shown = tab ?? FACT_TABS.find((key) => left(key) > 0) ?? FACT_TABS.find((key) => byTab(key).length > 0) ?? "experience";
  const inTab = byTab(shown);
  const fileName = resume.data?.original_filename ?? null;

  const decide = (decisions: FactDecision[]) => review.mutate(decisions, { onSuccess: () => setFixing(null) });
  const rowProps = (fact: RecordFact) => ({
    fact,
    lines: lines && fact.provenance?.document_id === latest ? lines : undefined,
    busy: review.isPending,
    fixing: fixing === fact.id,
    onFix: () => setFixing(fixing === fact.id ? null : fact.id),
    onDecide: decide,
  });

  return (
    <>
      {resume.data && resume.data.hidden_text_chars > 0 && (
        <HiddenTextPanel chars={resume.data.hidden_text_chars} flags={resume.data.hidden_text_flags} />
      )}
      <div className={styles.fgrid}>
        <section className={`${styles.panel} rise`} style={{ ["--rise-delay" as string]: "60ms" }} aria-label="Facts read from your resume">
          <div className={styles.tabhead}>
            <h2 className={styles.panelTitle} id="facts-title">
              To review
              <small>Each fact shows the resume line it came from.</small>
            </h2>
            <Segmented
              label="Fact kind"
              items={FACT_TABS.map((key) => ({
                href: tabHref(key),
                label: TAB_LABELS[key],
                count: left(key),
                countTone: left(key) > 0 ? "red" : undefined,
                current: key === shown,
              }))}
            />
          </div>
          <p className={styles.tabnote}>{tabNote(shown, inTab)}</p>

          <div aria-label={`${TAB_LABELS[shown]} facts`} role="region">
            {inTab.length === 0 ? (
              <p className="muted">Nothing of this kind was read from your resume.</p>
            ) : shown === "skills" ? (
              <More key={shown} count={inTab.length} first={SKILLS} noun="skills">
                {(limit) => (
                  <ul className={styles.skgrid}>
                    {inTab.slice(0, limit).map((fact) => (
                      <SkillCard key={fact.id} {...rowProps(fact)} />
                    ))}
                  </ul>
                )}
              </More>
            ) : (
              <More key={shown} count={inTab.length} first={ROWS} noun="facts">
                {(limit) => (
                  <ul className={styles.fxlist}>
                    {inTab.slice(0, limit).map((fact) => (
                      <FactRow key={fact.id} {...rowProps(fact)} />
                    ))}
                  </ul>
                )}
              </More>
            )}
          </div>
          {review.isError && (
            <p role="alert" className={styles.problem}>
              {writeProblemText(review.error)}
            </p>
          )}
          <p role="status" className="sr-only">
            {review.isSuccess ? `Saved. ${review.data.unconfirmed_remaining} to review.` : ""}
          </p>
        </section>

        <div className={styles.rail}>
          <section className={`${styles.panel} ${styles.railPanel} rise`} style={{ ["--rise-delay" as string]: "100ms" }} aria-labelledby="progress-title">
            <h2 className={styles.panelTitle} id="progress-title">
              Review progress
              <small>{fileName ? `Read from ${fileName}, one bar per fact` : "One bar per fact"}</small>
            </h2>
            <span
              className={`${styles.factMeter} ${styles.tall}`}
              role="img"
              aria-label={`${facts.length} facts: ${okCount} confirmed, ${noCount} rejected, ${pending.length} to review`}
            >
              {states.map((state, index) => (
                <i key={facts[index].id} data-state={state === "pending" ? undefined : state === "no" ? "no" : "ok"} />
              ))}
            </span>
            <dl className={styles.counts}>
              <div>
                <dt>
                  <i data-state="pending" aria-hidden="true" />
                  To review
                </dt>
                <dd>{pending.length}</dd>
              </div>
              <div>
                <dt>
                  <i data-state="ok" aria-hidden="true" />
                  Confirmed
                </dt>
                <dd>{okCount}</dd>
              </div>
              <div>
                <dt>
                  <i data-state="no" aria-hidden="true" />
                  Rejected
                </dt>
                <dd>{noCount}</dd>
              </div>
            </dl>
          </section>

          <section className={`${styles.panel} ${styles.railPanel} rise`} style={{ ["--rise-delay" as string]: "140ms" }} aria-labelledby="kinds-title">
            <h2 className={styles.panelTitle} id="kinds-title">
              What we read
              <small>
                {facts.length} {facts.length === 1 ? "fact" : "facts"} by kind
              </small>
            </h2>
            <div className={styles.donut}>
              <Donut slices={kindSlices(facts)} caption="facts" size={96} />
              <ul className={styles.dl}>
                {kindSlices(facts).map((slice) => (
                  <li key={slice.label}>
                    <i style={{ background: toneColor(slice.tone) }} aria-hidden="true" />
                    <span>{slice.label}</span>
                    <b>{slice.value}</b>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className={`${styles.panel} ${styles.railPanel} ${styles.bulk} rise`} style={{ ["--rise-delay" as string]: "180ms" }} aria-label="Review the rest">
            <p>{pending.length > 0 ? `${pending.length} to review. They are ignored until you confirm them.` : "Every fact has been reviewed."}</p>
            {readable.length > 0 && (
              <Button isPending={review.isPending} onPress={() => decide(readable.map((fact) => ({ fact_id: fact.id, action: "confirm" })))}>
                <DoubleCheckGlyph size={14} />
                Confirm all remaining
              </Button>
            )}
            {readable.length < pending.length && (
              <small>
                {pending.length - readable.length} we could not check against your resume {pending.length - readable.length === 1 ? "is" : "are"} left for you to
                decide one by one.
              </small>
            )}
            <small>
              Each one can still be changed on your <Link href={RECORD_HREF}>record page</Link>.
            </small>
            <NavRow onBack={onBack} onContinue={onContinue} inline />
          </section>
        </div>
      </div>
    </>
  );
}

function NavRow({ onBack, onContinue, inline = false }: { onBack: () => void; onContinue: () => void; inline?: boolean }) {
  return (
    <div className={inline ? `${styles.navrow} ${styles.navrowRule}` : styles.navrow}>
      <Button onPress={onBack}>
        <ArrowLeftGlyph size={14} />
        Back
      </Button>
      <Button variant="primary" onPress={onContinue}>
        Continue
        <ArrowRightGlyph size={14} />
      </Button>
    </div>
  );
}

/** The first `first` items, and a button for the rest, so a long resume does not make a long page. */
function More({ count, first, noun, children }: { count: number; first: number; noun: string; children: (limit: number) => ReactNode }) {
  const [all, setAll] = useState(false);
  const limit = all ? count : first;
  return (
    <>
      {children(limit)}
      {count > first && (
        <div className={styles.more}>
          <Button size="sm" variant="quiet" onPress={() => setAll(!all)}>
            {all ? "Show fewer" : `Show ${count - first} more ${noun}`}
          </Button>
        </div>
      )}
    </>
  );
}

type RowProps = {
  fact: RecordFact;
  lines: DocumentLine[] | undefined;
  busy: boolean;
  fixing: boolean;
  onFix: () => void;
  onDecide: (decisions: FactDecision[]) => void;
};

// TODO(backend): the design has Undo on a decided fact. POST /v1/me/facts/review only confirms, corrects or rejects, and a
// rejected or confirmed fact cannot go back to waiting, so there is no Undo here; a decision is changed on the record page.
const STATUS_TEXT: Record<ReviewState, string> = { pending: "Needs you", ok: "Confirmed", fixed: "Fixed", no: "Rejected" };

/** The words a decision's button names: the skill itself, or "Role from L5". */
function shortName(fact: RecordFact, line: string | null): string {
  return fact.kind === "skill" ? fact.statement : `${factKindLabel(fact.kind)}${line ? ` from ${line}` : ""}`;
}

function StateTag({ state, unverified }: { state: ReviewState; unverified: boolean }) {
  if (state === "pending") {
    return unverified ? <Tag tone="warn">Check the names and dates</Tag> : <Tag tone="bad">Needs you</Tag>;
  }
  if (state === "no") return <Tag>Rejected</Tag>;
  if (state === "fixed") return <Tag tone="accent">Fixed</Tag>;
  return (
    <Tag tone="ok" icon={<CheckGlyph size={12} />}>
      Confirmed
    </Tag>
  );
}

function FactRow({ fact, lines, busy, fixing, onFix, onDecide }: RowProps) {
  const [quoted, setQuoted] = useState(false);
  const state = reviewState(fact);
  const line = fact.provenance ? lineLabel(lines, fact.provenance.span) : null;
  const name = shortName(fact, line);
  const quoteId = `quote-${fact.id}`;

  return (
    <li className={styles.fx} data-state={state}>
      <div className={styles.fxMeta}>
        <span className={styles.kind}>{factKindLabel(fact.kind)}</span>
        <StateTag state={state} unverified={isUnverified(fact)} />
        {fact.provenance && (
          <button type="button" className={styles.cite} aria-expanded={quoted} aria-controls={quoteId} onClick={() => setQuoted(!quoted)}>
            <PageGlyph size={12} />
            From your resume{line ? ` · ${line}` : ""}
          </button>
        )}
        {state === "pending" && !fixing && (
          <div className={styles.acts}>
            <Button variant="primary" size="sm" isDisabled={busy} aria-label={`Confirm ${name}`} onPress={() => onDecide([{ fact_id: fact.id, action: "confirm" }])}>
              Confirm
            </Button>
            <Button size="sm" isDisabled={busy} aria-label={`Fix ${name}`} onPress={onFix}>
              Fix
            </Button>
            <Button size="sm" isDisabled={busy} aria-label={`Reject ${name}`} onPress={() => onDecide([{ fact_id: fact.id, action: "reject" }])}>
              Reject
            </Button>
          </div>
        )}
      </div>
      <p>{fact.statement}</p>
      {fact.provenance && quoted && (
        <blockquote id={quoteId} className={styles.quote}>
          {fact.provenance.quote}
        </blockquote>
      )}
      {state === "fixed" && fact.status === "superseded" && <p className={styles.tabnote}>Replaced by your own words, on your record page.</p>}
      {fixing && <FixBox fact={fact} busy={busy} label="Correct this fact" save="Save and confirm" onCancel={onFix} onDecide={onDecide} />}
    </li>
  );
}

function SkillCard({ fact, lines, busy, fixing, onFix, onDecide }: RowProps) {
  const state = reviewState(fact);
  const line = fact.provenance ? lineLabel(lines, fact.provenance.span) : null;
  const unverified = state === "pending" && isUnverified(fact);
  return (
    <li className={styles.sk} data-state={state} data-open={fixing || undefined}>
      <b className={styles.skName}>{fact.statement}</b>
      <div className={styles.skTop}>
        <span className={styles.skSt}>
          {unverified ? "Check this one" : STATUS_TEXT[state]}
          {line ? ` · ${line}` : ""}
        </span>
        {state === "pending" && (
          <>
            <button
              type="button"
              className={`${styles.ib} ${styles.ibPri}`}
              disabled={busy}
              aria-label={`Confirm ${fact.statement}`}
              title="Confirm"
              onClick={() => onDecide([{ fact_id: fact.id, action: "confirm" }])}
            >
              <CheckGlyph size={13} />
            </button>
            <button type="button" className={styles.ib} disabled={busy} aria-label={`Fix ${fact.statement}`} aria-expanded={fixing} title="Fix" onClick={onFix}>
              <PenGlyph size={13} />
            </button>
            <button
              type="button"
              className={styles.ib}
              disabled={busy}
              aria-label={`Reject ${fact.statement}`}
              title="Reject"
              onClick={() => onDecide([{ fact_id: fact.id, action: "reject" }])}
            >
              <CrossGlyph size={13} />
            </button>
          </>
        )}
      </div>
      {fixing && <FixBox fact={fact} busy={busy} label="Correct this skill" save="Save" onCancel={onFix} onDecide={onDecide} />}
    </li>
  );
}

/** The fix: the fact's words in a field; saving the same words is a confirmation, other words replace the fact. */
function FixBox({
  fact,
  busy,
  label,
  save,
  onCancel,
  onDecide,
}: {
  fact: RecordFact;
  busy: boolean;
  label: string;
  save: string;
  onCancel: () => void;
  onDecide: (decisions: FactDecision[]) => void;
}) {
  const [problem, setProblem] = useState<string | null>(null);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = String(new FormData(event.currentTarget).get("statement") ?? "").trim();
    if (next === "") {
      setProblem("Write something, or cancel.");
      return;
    }
    setProblem(null);
    onDecide([next === fact.statement ? { fact_id: fact.id, action: "confirm" } : { fact_id: fact.id, action: "correct", statement: next }]);
  }
  return (
    <form className={styles.fixbox} onSubmit={submit} noValidate>
      <TextField name="statement" label={label} defaultValue={fact.statement} maxLength={2000} error={problem} autoFocus />
      <div className={styles.acts}>
        <Button type="submit" variant="primary" size="sm" isPending={busy}>
          {save}
        </Button>
        <Button size="sm" isDisabled={busy} onPress={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
