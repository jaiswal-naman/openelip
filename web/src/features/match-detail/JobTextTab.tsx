"use client";

import { useQuery } from "@tanstack/react-query";
import { useId, useMemo } from "react";
import { Panel } from "@/components/ui/Panel";
import { ErrorState } from "@/components/ui/States";
import { highlightAnnouncement, lineNumberAt } from "@/features/matches/lines";
import { type MatchData, resumeTextQuery } from "@/features/matches/queries";
import { useApi } from "@/lib/api/context";
import { VERDICT_LABELS } from "@/lib/labels";
import { citationResolves, HighlightedText } from "@/ui/patterns/HighlightedText";
import { type NumberedItem, VERDICT_KEY } from "./model";
import { Selected } from "./EvidenceTab";
import styles from "./matchDetail.module.css";

/**
 * The posting next to the record's words (design 04-match-detail, Job text; MAT-04). Picking a requirement marks its exact
 * sentence in the posting, but only while the words are still at the stored span of the posting as it reads now; a
 * posting that changed since says so instead of marking a nearby guess. On the right are the cited resume words, and the
 * resume line they sit on once the resume text has loaded (it is loaded only on this tab, for a fact from a document).
 */
export function JobTextTab({
  match,
  items,
  selected,
  onSelect,
}: {
  match: MatchData;
  items: NumberedItem[];
  selected: number | null;
  onSelect: (requirementId: number) => void;
}) {
  const api = useApi();
  const headingId = useId();
  const active = items.find(({ item }) => item.requirement.id === selected) ?? items[0] ?? null;

  const jobPoints = useMemo(() => Array.from(match.description), [match.description]);
  const jobCitation = active?.item.requirement.job_citation ?? null;
  const jobResolves = active !== null && jobCitation !== null && citationResolves(jobPoints, jobCitation.span, active.item.requirement.text);

  const cited = active?.item.record_citations.find((citation) => citation.source !== null) ?? null;
  const source = cited?.source ?? null;
  const resume = useQuery({ ...resumeTextQuery(api, source?.document_id ?? ""), enabled: source !== null });
  const resumeText = resume.data?.text ?? null;
  const resumePoints = useMemo(() => (resumeText === null ? null : Array.from(resumeText)), [resumeText]);
  const resumeResolves = source !== null && cited !== null && resumePoints !== null && citationResolves(resumePoints, source.span, cited.quote);
  const resumeLine = resumeResolves && resumeText !== null && source !== null ? lineNumberAt(resumeText, source.span.start) : null;

  return (
    <Panel
      title="Job text and your resume"
      sub="The posting on the left, your resume's words for the selected requirement on the right"
      aside={
        items.length > 0 && (
          <div className={styles.chipsel} role="group" aria-label="Pick a requirement">
            {items.map(({ no, item }) => (
              <button
                key={item.requirement.id}
                type="button"
                data-v={VERDICT_KEY[item.verdict]}
                aria-pressed={item.requirement.id === active?.item.requirement.id}
                aria-label={`Requirement ${no}: ${VERDICT_LABELS[item.verdict]}`}
                onClick={() => onSelect(item.requirement.id)}
              >
                {no}
              </button>
            ))}
          </div>
        )
      }
      className={styles.jobPanel}
    >
      <div className={styles.split}>
        <div className={styles.pane}>
          <h3 id={headingId} className={styles.paneTitle}>
            <span className={styles.ab} aria-hidden="true">
              A
            </span>
            Job text
          </h3>
          {active !== null && !jobResolves && jobCitation !== null && (
            <p className={styles.note}>This posting has changed since: &ldquo;{jobCitation.quote}&rdquo;</p>
          )}
          {match.description.trim() === "" ? (
            <p className={styles.note}>The posting text is not available.</p>
          ) : (
            <div className={styles.jt} role="region" aria-labelledby={headingId} tabIndex={0}>
              <HighlightedText
                text={match.description}
                span={jobResolves && jobCitation !== null ? jobCitation.span : null}
                announcement={highlightAnnouncement(jobResolves, resumeLine)}
                callout={active === null ? undefined : active.index + 1}
              />
            </div>
          )}
        </div>
        <div className={styles.pane}>
          <h3 className={styles.paneTitle}>
            <span className={styles.ab} aria-hidden="true">
              B
            </span>
            Your resume
          </h3>
          {active === null ? (
            <p className={styles.note}>No requirements were recorded for this match.</p>
          ) : (
            <div className={styles.selbox}>
              <Selected no={active.no} item={active.item} label={false} />
              {resumeLine !== null && <p className={styles.note}>Your resume states it on line {resumeLine}.</p>}
              {source !== null && resume.isError && (
                <ErrorState what="Could not load your resume text." error={resume.error} onRetry={() => void resume.refetch()} />
              )}
              {resumeText !== null && source !== null && !resumeResolves && <p className={styles.note}>Withheld: citation did not resolve</p>}
            </div>
          )}
        </div>
      </div>
    </Panel>
  );
}
