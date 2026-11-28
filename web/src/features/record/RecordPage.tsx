"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Tab, TabList, TabPanel, Tabs } from "react-aria-components";
import { SegmentMeter } from "@/components/charts/SegmentMeter";
import { Button } from "@/components/ui/Button";
import { LinkButton } from "@/components/ui/LinkButton";
import { Panel } from "@/components/ui/Panel";
import { segmentedClass } from "@/components/ui/Segmented";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Tag } from "@/components/ui/Tag";
import { TitleBlock } from "@/components/ui/TitleBlock";
import { LocalTime } from "@/components/ui/Viewer";
import { useMe } from "@/features/auth/queries";
import { useAiConsent } from "@/features/consent/useAiConsent";
import { useApi } from "@/lib/api/context";
import { useViewer } from "@/lib/viewer";
import { answerProposal, type RecordDocument, type RecordEvent, type RecordView, proposalsQuery, unconfirmedFactsQuery, useRecordWrite } from "./api";
import { AiOffNotice } from "./AiOffNotice";
import { ChangeLog, useChangeLog } from "./ChangeLog";
import { CONSTRAINT_ORDER } from "./constraints";
import { ConstraintsTab } from "./ConstraintsTab";
import { composition } from "./facts";
import { FactsTab } from "./FactsTab";
import { DocGlyph, TickGlyph, UploadGlyph } from "./glyphs";
import { constraintSubject, documentStatusLabel, entityLabel, parseProblemLabel, sizeLabel, writeProblemText } from "./labels";
import { PreferencesTab } from "./PreferencesTab";
import styles from "./recordPage.module.css";
import { useResume } from "./useResume";

const SIGN_IN = `/sign-in?next=${encodeURIComponent("/app/record")}`;

export const RECORD_TABS = ["facts", "constraints", "preferences", "documents", "log"] as const;
export type RecordTab = (typeof RECORD_TABS)[number];
const isTab = (value: string | null): value is RecordTab => (RECORD_TABS as readonly string[]).includes(value ?? "");

/**
 * Your record (design 16-your-record): the counts in one strip, then five tabs, Facts · Constraints · Preferences ·
 * Documents · Change log, so the page fits one screen. The tab is in the address (`?tab=log`) and survives a reload.
 * Everything here is editable and every change is in the change log (REC-05). Nothing needs the AI processing consent
 * except reading a new resume, and that says why it is off.
 */
export function RecordPage({ initialTab = null }: { initialTab?: string | null }) {
  const router = useRouter();
  const me = useMe();
  const { record, resume } = useResume();
  const unconfirmed = useQuery(unconfirmedFactsQuery(useApi()));
  const log = useChangeLog();
  const [tab, setTab] = useState<RecordTab>(isTab(initialTab) ? initialTab : "facts");

  // A session that ended while the page was open: back to sign in, and then back here.
  useEffect(() => {
    if (me.data === null) router.replace(SIGN_IN);
  }, [me.data, router]);

  function choose(next: RecordTab) {
    setTab(next);
    // The App Router keeps useSearchParams in step with replaceState, and nothing is fetched again.
    const url = new URL(window.location.href);
    if (next === "facts") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.replaceState(window.history.state, "", url);
  }

  const failed = record.error ?? unconfirmed.error;
  if (failed) {
    return (
      <ErrorState
        what="Could not load your record."
        error={failed}
        onRetry={() => {
          void record.refetch();
          void unconfirmed.refetch();
        }}
      />
    );
  }
  if (!record.data || !unconfirmed.data) {
    return (
      <p role="status" className="muted">
        Loading your record.
      </p>
    );
  }
  const view = record.data;
  const toReview = unconfirmed.data;
  const logCount = log.data?.pages.reduce((sum, page) => sum + page.events.length, 0);
  const constraintsSet = CONSTRAINT_ORDER.filter((kind) => view.constraints.some((constraint) => constraint.kind === kind)).length;
  const counts: Record<RecordTab, string> = {
    facts: String(view.facts.length),
    constraints: `${constraintsSet} of ${CONSTRAINT_ORDER.length}`,
    preferences: String(view.preferences.length),
    documents: String(view.documents.length),
    log: logCount === undefined ? "…" : `${logCount}${log.hasNextPage ? "+" : ""}`,
  };
  const names: Record<RecordTab, string> = { facts: "Facts", constraints: "Constraints", preferences: "Preferences", documents: "Documents", log: "Change log" };

  return (
    <div className={styles.page}>
      <TitleBlock
        eyebrow="Your record"
        title="Your record"
        lines={
          <p className={styles.lead}>
            Only what you confirm is used. Every change is logged in the Change log. Each confirmed fact has a number, Record N, in the order it was added.
          </p>
        }
      />

      {view.open_proposals > 0 && <Proposals count={view.open_proposals} />}

      <Strip view={view} waiting={toReview.length} constraintsSet={constraintsSet} onReview={() => choose("facts")} />

      <Tabs selectedKey={tab} onSelectionChange={(key) => choose(key as RecordTab)} className={styles.tabs}>
        <TabList aria-label="Record sections" className={`${segmentedClass.list} ${styles.tabList}`}>
          {RECORD_TABS.map((id) => (
            <Tab key={id} id={id} className={segmentedClass.item}>
              {names[id]}
              <em className={segmentedClass.count} data-tone={id === "facts" && toReview.length > 0 ? "red" : undefined}>
                {counts[id]}
              </em>
            </Tab>
          ))}
        </TabList>
        <TabPanel id="facts" className={styles.panelBody}>
          <FactsTab facts={view.facts} toReview={toReview} document={resume.data?.lines ? { id: resume.data.id, lines: resume.data.lines } : undefined} />
        </TabPanel>
        <TabPanel id="constraints" className={styles.panelBody}>
          <ConstraintsTab constraints={view.constraints} />
        </TabPanel>
        <TabPanel id="preferences" className={styles.panelBody}>
          <PreferencesTab preferences={view.preferences} />
        </TabPanel>
        <TabPanel id="documents" className={styles.panelBody}>
          <Documents documents={view.documents} />
        </TabPanel>
        <TabPanel id="log" className={styles.panelBody}>
          <Panel title="Change log" sub="Every change to your record" aside={logCount !== undefined && logCount > 0 ? <Tag>{`${logCount} shown`}</Tag> : undefined}>
            <ChangeLog />
          </Panel>
        </TabPanel>
      </Tabs>
    </div>
  );
}

/** The four counts over the tabs, each from what the page loaded: nothing here is guessed. */
function Strip({ view, waiting, constraintsSet, onReview }: { view: RecordView; waiting: number; constraintsSet: number; onReview: () => void }) {
  const kinds = composition(view.facts);
  const parts = [
    { key: "ex", value: kinds.experience, label: "experience", className: styles.ex },
    { key: "sk", value: kinds.skills, label: kinds.skills === 1 ? "skill" : "skills", className: styles.sk },
    { key: "ed", value: kinds.education, label: "education", className: styles.ed },
    { key: "ot", value: kinds.other, label: "other", className: styles.ot },
  ].filter((part) => part.value > 0);
  const read = view.documents.filter((document) => document.status === "succeeded");
  const total = view.facts.length;

  return (
    <dl className={styles.strip} aria-label="Your record in numbers">
      <div className={styles.cell} data-zero={total === 0 || undefined}>
        <dt>Confirmed facts</dt>
        <dd className={styles.value}>{total}</dd>
        {parts.length > 0 && (
          <dd>
            <span className={styles.comp} role="img" aria-label={`${total} confirmed facts: ${parts.map((part) => `${part.value} ${part.label}`).join(", ")}`}>
              {parts.map((part) => (
                <i key={part.key} className={part.className} style={{ flex: part.value }} />
              ))}
            </span>
          </dd>
        )}
        {parts.length > 0 && (
          <dd>
            <ul className={styles.ckey} aria-hidden="true">
              {parts.map((part) => (
                <li key={part.key}>
                  <i className={part.className} />
                  {part.value} {part.label}
                </li>
              ))}
            </ul>
          </dd>
        )}
      </div>
      <div className={styles.cell} data-zero={waiting === 0 || undefined} data-tone={waiting > 0 ? "red" : undefined}>
        <dt>Waiting for review</dt>
        <dd className={styles.value}>{waiting}</dd>
        {waiting > 0 && (
          <dd>
            <button type="button" className={styles.jump} onClick={onReview}>
              Review them
            </button>
          </dd>
        )}
      </div>
      <div className={styles.cell} data-zero={read.length === 0 || undefined}>
        <dt>Resumes read</dt>
        <dd className={styles.value}>{read.length}</dd>
        {read[0] && <dd className={styles.small}>{read[0].original_filename ?? "Resume"}</dd>}
      </div>
      <div className={styles.cell} data-zero={constraintsSet === 0 || undefined}>
        <dt>Constraints set</dt>
        <dd className={styles.value}>
          {constraintsSet}
          <em>of {CONSTRAINT_ORDER.length}</em>
        </dd>
        <dd>
          <SegmentMeter met={constraintsSet} total={CONSTRAINT_ORDER.length} label={`${constraintsSet} of ${CONSTRAINT_ORDER.length} constraints set`} className={styles.meter} />
        </dd>
      </div>
    </dl>
  );
}

/** What was proposed by someone other than the person, which changes nothing until they confirm it (CHT-03). */
function Proposals({ count }: { count: number }) {
  const api = useApi();
  const proposals = useQuery(proposalsQuery(api));
  const answer = useRecordWrite(answerProposal);

  return (
    <Panel title={`${count} ${count === 1 ? "change" : "changes"} proposed by the agent`} sub="Nothing changes until you confirm it.">
      {proposals.isError ? (
        <ErrorState what="Could not load the proposed changes." error={proposals.error} onRetry={() => void proposals.refetch()} />
      ) : (
        <ul className={styles.rows} aria-label="Proposed changes">
          {(proposals.data ?? []).map((event) => (
            <li key={event.id} className={styles.row}>
              <p>{describeProposal(event)}</p>
              <span className={styles.btns}>
                <Button size="sm" variant="primary" isDisabled={answer.isPending} onPress={() => answer.mutate({ id: event.id, answer: "confirm" })}>
                  Confirm
                </Button>
                <Button size="sm" isDisabled={answer.isPending} onPress={() => answer.mutate({ id: event.id, answer: "decline" })}>
                  Decline
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {answer.isError && (
        <p role="alert" className={styles.problem}>
          {writeProblemText(answer.error)}
        </p>
      )}
    </Panel>
  );
}

const PROPOSAL_VERBS: Record<string, string> = { create: "Add", update: "Change", remove: "Remove" };

/** "Add excluded company: Acme Co.": what the proposal would do, from the words it carries. */
function describeProposal(event: RecordEvent): string {
  const snapshot = event.after ?? event.before;
  const subject = event.entity === "constraint" ? constraintSubject(String(snapshot?.kind ?? "")) : entityLabel(event.entity).toLowerCase();
  return `${PROPOSAL_VERBS[event.operation] ?? event.operation} ${subject}: ${String(snapshot?.statement ?? "")}`;
}

/** The resumes uploaded, how each was read, and what was removed from it. Reading a new one is the one AI feature here. */
function Documents({ documents }: { documents: RecordDocument[] }) {
  const ai = useAiConsent();
  const { locale } = useViewer();
  const read = documents.filter((document) => document.status === "succeeded").length;
  return (
    <Panel
      title="Documents"
      sub={documents.length === 0 ? "No resume uploaded yet" : `${read} ${read === 1 ? "resume" : "resumes"} read`}
      aside={
        ai.gate === "ready" ? (
          <LinkButton href="/onboarding?step=upload" size="sm">
            <UploadGlyph />
            Upload new
          </LinkButton>
        ) : undefined
      }
    >
      {ai.gate !== "ready" && ai.gate !== "loading" && <AiOffNotice reason={ai.gate} />}
      {documents.length === 0 ? (
        <EmptyState>No resume uploaded yet.</EmptyState>
      ) : (
        <ul className={styles.docs} aria-label="Uploaded documents">
          {documents.map((document) => (
            <li key={document.id} className={styles.doc}>
              <span className={styles.tic}>
                <DocGlyph />
              </span>
              <div className={styles.grow}>
                <b>{document.original_filename ?? "Resume"}</b>
                <small>
                  {sizeLabel(document.byte_size, locale)} · <LocalTime iso={document.created_at} />
                  {document.hidden_text_chars > 0 && ` · ${document.hidden_text_chars} characters of hidden text removed`}
                  {document.parse_error_code && ` · ${parseProblemLabel(document.parse_error_code)}`}
                </small>
              </div>
              <Tag tone={document.status === "succeeded" ? "ok" : document.status === "failed" ? "bad" : "neutral"} icon={document.status === "succeeded" ? <TickGlyph /> : undefined}>
                {documentStatusLabel(document.status)}
              </Tag>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
