"use client";

import { useState } from "react";
import { Form } from "react-aria-components";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { EmptyState } from "@/components/ui/States";
import { TextField } from "@/components/ui/TextField";
import { LocalTime } from "@/components/ui/Viewer";
import { addFact, type DocumentLine, type FactDecision, type FactKind, type RecordFact, reviewFacts, useRecordWrite } from "./api";
import { type FactCard, intoColumns, latestAdded, layoutFacts, type Numbered, rangeLabel } from "./facts";
import { FactReview } from "./FactReview";
import { SelectField } from "./formFields";
import { CrossGlyph, PencilGlyph, PlusGlyph, TickGlyph, TrashGlyph } from "./glyphs";
import { factKindLabel, sourceLabel, writeProblemText } from "./labels";
import styles from "./recordPage.module.css";
import { StatementEditor } from "./StatementEditor";

const KIND_OPTIONS = ["role", "achievement", "skill", "education", "certification", "project", "other"].map((value) => ({ value, label: factKindLabel(value) }));

type Props = {
  facts: RecordFact[];
  /** Facts read from a resume and not yet confirmed: shown first, since none of them is used until confirmed. */
  toReview: RecordFact[];
  document?: { id: string; lines: DocumentLine[] };
};

/**
 * The Facts tab: anything still to review, then the confirmed facts, the only ones used anywhere (REC-02), as cards: a role
 * with its achievements, other facts alone, skills as chips. Each carries its number, Record N. A fact can be reworded or
 * removed in place, and one can be added by hand, which needs no AI and no consent. Rewording replaces the fact with one
 * in the person's words; removing retires it. Both are in the change log.
 */
export function FactsTab({ facts, toReview, document }: Props) {
  const write = useRecordWrite(reviewFacts);
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const decide = (decision: FactDecision) => write.mutate([decision], { onSuccess: () => setEditing(null) });
  const layout = layoutFacts(facts);
  const actions: FactActions = { editing, setEditing, decide, pending: write.isPending };

  return (
    <div className={styles.tabs}>
      {toReview.length > 0 && (
        <Panel title={`Facts to review (${toReview.length})`} sub="Read from your resume. None of them is used until you confirm it.">
          <FactReview facts={toReview} document={document} />
        </Panel>
      )}

      <Panel
        className={styles.wrapHead}
        title="Experience, skills and education"
        sub={factsSub(facts.length)}
        aside={
          <span className={styles.tbar}>
            {facts.length > 0 && <Provenance facts={facts} />}
            <Button size="sm" aria-expanded={adding} onPress={() => setAdding((open) => !open)}>
              <PlusGlyph />
              Add a fact
            </Button>
          </span>
        }
      >
        {adding && <AddFact />}
        {facts.length === 0 ? (
          <EmptyState>No confirmed facts yet. Upload a resume and confirm what is read from it, or add a fact by hand.</EmptyState>
        ) : (
          <>
            {layout.cards.length > 0 && (
              <div className={styles.fgrid}>
                {intoColumns(layout.cards, 3).map((column, index) => (
                  <div key={index} className={styles.fcol}>
                    {column.map((card) => (
                      <FactCardView key={card.head.fact.id} card={card} actions={actions} />
                    ))}
                  </div>
                ))}
              </div>
            )}
            {layout.skills.length > 0 && <Skills skills={layout.skills} actions={actions} />}
          </>
        )}
        {write.isError && (
          <p role="alert" className={styles.problem}>
            {writeProblemText(write.error)}
          </p>
        )}
      </Panel>
    </div>
  );
}

/** "23 confirmed facts, Records 1 to 23". */
function factsSub(count: number): string {
  if (count === 0) return "No confirmed facts yet";
  return count === 1 ? "1 confirmed fact, Record 1" : `${count} confirmed facts, Records 1 to ${count}`;
}

type FactActions = { editing: string | null; setEditing: (id: string | null) => void; decide: (decision: FactDecision) => void; pending: boolean };

/** "All from your resume · added 28 Nov 19:40", or how many came from where when they did not all come from one place. */
function Provenance({ facts }: { facts: RecordFact[] }) {
  const latest = latestAdded(facts);
  const sources = new Map<string, number>();
  for (const fact of facts) sources.set(fact.source, (sources.get(fact.source) ?? 0) + 1);
  const words =
    sources.size === 1
      ? `All ${sourceLabel(facts[0].source).charAt(0).toLowerCase()}${sourceLabel(facts[0].source).slice(1)}`
      : [...sources].map(([source, count]) => `${count} ${sourceLabel(source).toLowerCase()}`).join(" · ");
  return (
    <span className={styles.prov}>
      <TickGlyph size={14} />
      <span>
        {words}
        {latest && (
          <>
            {" "}
            · last added <LocalTime iso={latest} />
          </>
        )}
      </span>
    </span>
  );
}

function EditRemove({ item, actions, describe }: { item: Numbered; actions: FactActions; describe: string }) {
  return (
    <span className={styles.acts}>
      <button type="button" className={styles.ib} disabled={actions.pending} aria-label={`Edit Record ${item.n}: ${describe}`} onClick={() => actions.setEditing(item.fact.id)}>
        <PencilGlyph />
      </button>
      <button
        type="button"
        className={`${styles.ib} ${styles.del}`}
        disabled={actions.pending}
        aria-label={`Remove Record ${item.n}: ${describe}`}
        onClick={() => actions.decide({ fact_id: item.fact.id, action: "reject" })}
      >
        <TrashGlyph />
      </button>
    </span>
  );
}

function Editor({ item, actions }: { item: Numbered; actions: FactActions }) {
  return (
    <StatementEditor
      label="Your wording"
      initial={item.fact.statement}
      pending={actions.pending}
      onCancel={() => actions.setEditing(null)}
      onSave={(statement) => actions.decide({ fact_id: item.fact.id, action: "correct", statement })}
    />
  );
}

/** A role with its achievements under it, or one fact on its own. */
function FactCardView({ card, actions }: { card: FactCard; actions: FactActions }) {
  const { head, children } = card;
  const isRole = head.fact.kind === "role";
  const childNames = children.length === 0 ? "" : `, with ${rangeLabel(children, "items")}`;
  return (
    <article className={`${styles.fc} rise`} aria-label={`Record ${head.n}, ${factKindLabel(head.fact.kind).toLowerCase()}${childNames}`}>
      <div className={styles.fh}>
        <span className={styles.rn}>Record {head.n}</span>
        <span className={`${styles.kind} ${styles.grow}`}>{factKindLabel(head.fact.kind)}</span>
        {actions.editing !== head.fact.id && <EditRemove item={head} actions={actions} describe={head.fact.statement} />}
      </div>
      {actions.editing === head.fact.id ? (
        <div className={styles.edit}>
          <Editor item={head} actions={actions} />
        </div>
      ) : (
        <p className={styles.ft} data-plain={isRole ? undefined : true}>
          {head.fact.statement}
        </p>
      )}
      {children.length > 0 && (
        <ul className={styles.achs}>
          {children.map((child) =>
            actions.editing === child.fact.id ? (
              <li key={child.fact.id} className={styles.ach} data-editing>
                <Editor item={child} actions={actions} />
              </li>
            ) : (
              <li key={child.fact.id} className={styles.ach}>
                <span className={styles.rn} title={`Record ${child.n}`}>
                  <span className="sr-only">Record </span>
                  {child.n}
                </span>
                <p>{child.fact.statement}</p>
                <EditRemove item={child} actions={actions} describe={child.fact.statement} />
              </li>
            ),
          )}
        </ul>
      )}
    </article>
  );
}

/** The skills as chips, each with its number and a remove button. Rewording a skill is removing it and adding the new one. */
function Skills({ skills, actions }: { skills: Numbered[]; actions: FactActions }) {
  return (
    <article className={`${styles.fc} ${styles.skc} rise`} aria-label={`Skills, ${rangeLabel(skills, "skills")}`}>
      <div className={styles.fh}>
        <span className={`${styles.kind} ${styles.grow}`}>Skills</span>
        <span className={styles.kind}>{rangeLabel(skills, "skills")}</span>
      </div>
      <ul className={styles.skills}>
        {skills.map((item) => (
          <li key={item.fact.id} className={styles.chip}>
            <span className={styles.rn} title={`Record ${item.n}`}>
              <span className="sr-only">Record </span>
              {item.n}
            </span>
            {item.fact.statement}
            <button
              type="button"
              className={`${styles.ib} ${styles.del}`}
              disabled={actions.pending}
              aria-label={`Remove Record ${item.n}: ${item.fact.statement}`}
              onClick={() => actions.decide({ fact_id: item.fact.id, action: "reject" })}
            >
              <CrossGlyph />
            </button>
          </li>
        ))}
      </ul>
    </article>
  );
}

/** A fact written by the person: confirmed at once, because they wrote it. */
function AddFact() {
  const add = useRecordWrite(addFact);
  const [kind, setKind] = useState<FactKind>("role");
  const [statement, setStatement] = useState("");
  const [empty, setEmpty] = useState<string | null>(null);

  return (
    <Form
      validationBehavior="aria"
      className={styles.addf}
      aria-label="Add a fact"
      onSubmit={(event) => {
        event.preventDefault();
        if (statement.trim() === "") {
          setEmpty("Write the fact first.");
          return;
        }
        setEmpty(null);
        add.mutate({ kind, statement: statement.trim() }, { onSuccess: () => setStatement("") });
      }}
    >
      <SelectField label="Kind" value={kind} options={KIND_OPTIONS} onChange={(next) => setKind(next as FactKind)} />
      <TextField label="The fact, in your words" value={statement} onChange={setStatement} error={empty} autoFocus />
      <Button type="submit" variant="primary" isPending={add.isPending}>
        <PlusGlyph />
        Add fact
      </Button>
      {add.isError && (
        <p role="alert" className={styles.problem}>
          {writeProblemText(add.error)}
        </p>
      )}
    </Form>
  );
}
