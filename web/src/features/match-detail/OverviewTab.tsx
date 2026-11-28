"use client";

import { Panel } from "@/components/ui/Panel";
import { LocalTime } from "@/components/ui/Viewer";
import { arrangementsText, payText, sourceLabel, unplacedWords } from "@/features/jobs/jobs";
import type { MatchData } from "@/features/matches/queries";
import { REMOTE_NOT_STATED, VERDICT_LABELS } from "@/lib/labels";
import { useViewer } from "@/lib/viewer";
import { ArrowIcon, CheckIcon, ChevronRightIcon, HomeIcon, ListIcon, PayIcon, PinIcon } from "./icons";
import { type FitCounts, fitLabel, fitLine, type NumberedItem, VERDICT_KEY } from "./model";
import styles from "./matchDetail.module.css";
import { VerdictTag } from "./VerdictTag";

const GAPS_SHOWN = 5; // the rest are one click away on Evidence, so the page stays one screen tall

/**
 * The match at a glance (design 04-match-detail, Overview; DECISIONS 7): one meter segment per required item in posting
 * order, the facts the posting states, and the required items that are not fully met. Selecting a segment or a row opens
 * it on the Evidence tab. Every number is counted from the API's verdicts; preferred items are left out of the meter.
 */
export function OverviewTab({
  match,
  items,
  fit,
  selected,
  onOpen,
  onAll,
}: {
  match: MatchData;
  items: NumberedItem[];
  fit: FitCounts;
  selected: number | null;
  onOpen: (requirementId: number) => void;
  onAll: () => void;
}) {
  const viewer = useViewer();
  const { job } = match;
  const required = items.filter(({ item }) => item.requirement.importance === "required");
  const gaps = required.filter(({ item }) => item.verdict !== "met");
  const words = unplacedWords(job);
  const remote = arrangementsText(job.work_arrangements);

  return (
    <div className={styles.overview}>
      <div className={styles.row2}>
        <Panel title="Required items met" sub="One segment per requirement, in posting order. Select one to read it." delay={60} className={styles.fitPanel}>
          {fit.total === 0 ? (
            <p className={styles.note}>The posting marks no item as required, so there is nothing to count here. Every item is on the Evidence tab.</p>
          ) : (
            <>
              <div className={styles.bigfit}>
                <b>{fit.met}</b>
                <span>{fitLine(fit)}</span>
              </div>
              <div className={styles.meter} role="group" aria-label={fitLabel(fit)}>
                {required.map(({ no, item }) => (
                  <button
                    key={item.requirement.id}
                    type="button"
                    data-v={VERDICT_KEY[item.verdict]}
                    data-selected={item.requirement.id === selected || undefined}
                    aria-label={`Requirement ${no}: ${VERDICT_LABELS[item.verdict]}. ${item.requirement.text}`}
                    onClick={() => onOpen(item.requirement.id)}
                  />
                ))}
              </div>
              <div className={styles.mnums} aria-hidden="true">
                {required.map(({ no, item }) => (
                  <span key={item.requirement.id}>{no}</span>
                ))}
              </div>
              <p className={styles.legend}>
                <i data-v="met" aria-hidden="true" />
                met
                {fit.partly > 0 && (
                  <>
                    <i data-v="part" aria-hidden="true" />
                    partly met
                  </>
                )}
                {fit.notMet > 0 && (
                  <>
                    <i data-v="not" aria-hidden="true" />
                    not met
                  </>
                )}
                <i data-v="none" aria-hidden="true" />
                no evidence in your record
              </p>
            </>
          )}
        </Panel>

        <Panel title="Posting facts" sub="Read from the posting" delay={120} className={styles.factsPanel}>
          <dl className={styles.facts}>
            {words !== null && (
              <div>
                <PinIcon />
                <dt>Location</dt>
                <dd>{words}</dd>
              </div>
            )}
            <div>
              <HomeIcon />
              <dt>Remote</dt>
              <dd>{remote === REMOTE_NOT_STATED ? "Not stated" : remote}</dd>
            </div>
            <div>
              <PayIcon />
              <dt>Pay</dt>
              <dd>{payText(job.pay, viewer.locale)}</dd>
            </div>
            <div>
              <ListIcon />
              <dt>Source</dt>
              <dd>{sourceLabel(job.source.ats)}</dd>
            </div>
            <div>
              <CheckIcon />
              <dt>{job.status === "closed" ? "Last verified open" : "Verified open"}</dt>
              <dd>
                <LocalTime iso={job.last_verified_at} />
              </dd>
            </div>
          </dl>
        </Panel>
      </div>

      {fit.total > 0 && (
        <Panel
          title={gaps.length === 0 ? "Every required item is met" : "Not fully met"}
          sub={
            gaps.length === 0
              ? `All ${fit.total} required items have evidence in your record.`
              : `${gaps.length} of ${fit.total} required items. Select one to see the evidence.`
          }
          delay={160}
          aside={
            <button type="button" className={styles.lnk} onClick={onAll}>
              All requirements <ArrowIcon />
            </button>
          }
        >
          {gaps.length > 0 && (
            <ul className={styles.attn}>
              {gaps.slice(0, GAPS_SHOWN).map(({ no, item }) => (
                <li key={item.requirement.id}>
                  <button type="button" className={styles.at} onClick={() => onOpen(item.requirement.id)}>
                    <span className={styles.no}>{no}</span>
                    <span>{item.requirement.text}</span>
                    <VerdictTag verdict={item.verdict} />
                    <ChevronRightIcon />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {gaps.length > GAPS_SHOWN && (
            <p className={styles.note}>
              {gaps.length - GAPS_SHOWN} more on the{" "}
              <button type="button" className={styles.inlineLink} onClick={onAll}>
                Evidence tab
              </button>
              .
            </p>
          )}
        </Panel>
      )}
    </div>
  );
}
