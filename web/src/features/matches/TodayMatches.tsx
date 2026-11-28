"use client";

import Link from "next/link";
import { useId } from "react";
import { Button } from "@/components/ui/Button";
import { buttonClass } from "@/components/ui/buttonStyles";
import { CompanyBadge } from "@/components/ui/CompanyBadge";
import { LinkButton } from "@/components/ui/LinkButton";
import { Panel } from "@/components/ui/Panel";
import { EmptyState } from "@/components/ui/States";
import { Tag } from "@/components/ui/Tag";
import { LocalTime } from "@/components/ui/Viewer";
import { AgentGlyph, CheckGlyph, RecordGlyph } from "@/components/icons/design";
import { arrangementsText, locationText, sourceLabel } from "@/features/jobs/jobs";
import { describeFailure } from "@/lib/api/problems";
import { MATCH_REASON_LABELS, UNVERIFIED_LABELS } from "@/lib/labels";
import { firstNoEvidence, fitOf, sortMatches } from "./fit";
import type { MatchView, TodayMatches as Day } from "./queries";
import { useFeedback } from "./useFeedback";
import styles from "./views.module.css";

/** The short words of a field the posting leaves unsaid, as the card's tags write them; the full sentence is the tag's title. */
const UNVERIFIED_SHORT: Record<MatchView["unverified"][number], string> = {
  location_not_stated: "Location unverified",
  arrangement_not_stated: "Work arrangement unverified",
  arrangement_ambiguous: "Work arrangement unclear",
  salary_not_stated: "Pay not stated",
  salary_currency_differs: "Pay in another currency",
  employment_type_not_stated: "Employment type unverified",
  seniority_not_stated: "Level unverified",
};

export type Glance = {
  /** Decisions waiting; undefined while the brief and approvals load. */
  waiting: number | undefined;
  /** Roles screened out today (GET /v1/decisions/counts); undefined while loading or when it could not be read. */
  screened: number | undefined;
  brief: "Delivered" | "Not yet" | "Paused" | undefined;
};

/**
 * Today → Matches (design 02-today-matches): today's matches as two columns of cards, each with its rank, company, where it
 * is, what the posting leaves unsaid, the first required item with no evidence, where and when it was verified open, and a
 * fit ring of the required items met, ordered by today's ranking or by fit (`sort`); a side panel says where the
 * rest of today's roles went. Every number is read from the API or counted from its evidence.
 */
export function TodayMatches({ day, glance, sort }: { day: Day; glance: Glance; sort: MatchSort }) {
  const matches = sortMatches(day.matches, sort);

  return (
    <div className={styles.matchesView}>
      {matches.length === 0 && (
        <EmptyState action={<LinkButton href="/app/today?view=why-not">See what was held back</LinkButton>}>
          {day.run === null
            ? "No match run has finished for this day yet. Runs start after 03:00 in your time zone."
            : `Nothing in the current index meets your constraints well enough today. Checked the index: ${day.run.shown} shown, ${day.run.withheld} held back, ${day.run.filtered} filtered by your constraints. The next brief arrives by 07:00 tomorrow.`}
        </EmptyState>
      )}
      <ul className={styles.grid}>
        {matches.map((match, index) => (
          <li key={match.decision_id} className="rise" style={{ ["--rise-delay" as string]: `${index * 50}ms` }}>
            <FitCard match={match} />
          </li>
        ))}
        <li className="rise" style={{ ["--rise-delay" as string]: `${matches.length * 50}ms` }}>
          <AtAGlance matches={day.matches.length} glance={glance} />
        </li>
      </ul>
    </div>
  );
}

export type MatchSort = "rank" | "fit";

/** The sort switch (design .sorter): today's ranking or fit. It sits at the right of the tab row. */
export function MatchSorter({ sort, onSort }: { sort: MatchSort; onSort: (next: MatchSort) => void }) {
  return (
    <div className={styles.sorter} role="group" aria-label="Sort matches">
      <span>Sort</span>
      <button type="button" aria-pressed={sort === "rank"} onClick={() => onSort("rank")}>
        Today&apos;s ranking
      </button>
      <button type="button" aria-pressed={sort === "fit"} onClick={() => onSort("fit")}>
        Fit
      </button>
    </div>
  );
}

/** One match as a card. Everything from the posting is rendered as text, never as markup (threat T-04-31). */
export function FitCard({ match }: { match: MatchView }) {
  const headingId = useId();
  const { job } = match;
  const fit = fitOf(match);
  const gap = firstNoEvidence(match);
  const act = useFeedback(match.decision_id, match.feedback);
  const company = job.company_name.trim() === "" ? "Company not stated" : job.company_name;
  const remote = job.work_arrangements.includes("remote");
  const href = `/app/matches/${match.decision_id}`;
  const ask = `/app/agent?q=${encodeURIComponent(`What should I know about the ${job.title} role at ${company}?`)}`;

  return (
    <article className={styles.card} aria-labelledby={headingId} data-dismissed={act.isDismissed || undefined}>
      <div className={styles.top}>
        <CompanyBadge name={company} logoUrl={job.company_logo_url ?? undefined} />
        <div className={styles.body}>
          <h2 id={headingId} className={styles.title}>
            <Link href={href}>{job.title}</Link>
          </h2>
          <p className={styles.meta}>
            <span className={styles.rank}>#{match.rank_position}</span>
            <span aria-hidden="true">·</span>
            <span className={styles.company}>{company}</span>
            <span aria-hidden="true">·</span>
            <span>{locationText(job)}</span>
          </p>
          <p className={styles.tags}>
            {remote ? <Tag tone="ok">Remote</Tag> : <Tag>{job.work_arrangements.length === 0 ? "Remote: not stated" : arrangementsText(job.work_arrangements)}</Tag>}
            {match.unverified.map((flag) => (
              <span key={flag} title={UNVERIFIED_LABELS[flag]}>
                <Tag>{UNVERIFIED_SHORT[flag]}</Tag>
              </span>
            ))}
            {match.reason_codes.includes("material_change") && <Tag tone="accent">{MATCH_REASON_LABELS.material_change}</Tag>}
            {act.isSaved && <Tag tone="ok">Saved</Tag>}
            {act.isDismissed && <Tag tone="bad">Dismissed</Tag>}
          </p>
        </div>
      </div>
      {match.reason_codes.includes("material_change") && <p className={styles.changed}>{match.change_note ?? "The posting changed."}</p>}
      {gap !== null && (
        <p className={styles.gap}>
          <b>No evidence</b>
          <span>{gap}</span>
        </p>
      )}
      <p className={styles.src}>
        <CheckGlyph size={14} />
        <span>
          Verified open <LocalTime iso={job.last_verified_at} /> · Source: {sourceLabel(job.source.ats)}
        </span>
      </p>
      {act.error !== null && (
        <p role="alert" className={styles.problem}>
          {describeFailure(act.error)} The dismissal was not taken back.
        </p>
      )}
      <div className={styles.foot}>
        <FitRing met={fit.met} total={fit.total} />
        <span className={styles.acts}>
          {act.isDismissed ? (
            <>
              <span role="status" className="sr-only">
                Dismissed.
              </span>
              <Button size="sm" isPending={act.isPending} onPress={act.undismiss}>
                Undo dismiss
              </Button>
            </>
          ) : (
            <>
              <Link href={`${href}/tailor`} className={buttonClass("primary", "sm")} aria-label={`Tailor resume for ${job.title}`}>
                <RecordGlyph size={14} />
                Tailor resume
              </Link>
              <Link href={ask} className={buttonClass("secondary", "sm")} aria-label={`Ask about ${job.title}`}>
                <AgentGlyph size={14} />
                Ask
              </Link>
            </>
          )}
        </span>
      </div>
    </article>
  );
}

/** The fit ring (design .ring): the required items met out of all required, in the accent, on a hairline track. */
export function FitRing({ met, total }: { met: number; total: number }) {
  const C = 2 * Math.PI * 15;
  const part = total > 0 ? met / total : 0;
  const label = total === 0 ? "No required items listed" : `${met} of ${total} required items met`;
  return (
    <span className={styles.ring}>
      <svg viewBox="0 0 40 40" width="30" height="30" role="img" aria-label={label}>
        <circle className={styles.ringTrack} cx="20" cy="20" r="15" fill="none" strokeWidth="6" />
        {met > 0 && (
          <circle
            className={styles.ringOn}
            cx="20"
            cy="20"
            r="15"
            fill="none"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={`${(part * C).toFixed(2)} ${C.toFixed(2)}`}
            transform="rotate(-90 20 20)"
          />
        )}
      </svg>
      <span aria-hidden="true">
        {total === 0 ? (
          "No required items listed"
        ) : (
          <>
            <b>
              {met} of {total}
            </b>{" "}
            required met
          </>
        )}
      </span>
    </span>
  );
}

/** "Today at a glance": where the rest of today's roles went, each figure read from the API. */
function AtAGlance({ matches, glance }: { matches: number; glance: Glance }) {
  const { waiting, screened, brief } = glance;
  return (
    <Panel title="Today at a glance" sub="Where the rest of today's roles went" slim className={styles.glance}>
      <div className={styles.glanceGrid}>
        <Link href="/app/today?view=decisions" className={styles.cell}>
          <span>Needs you</span>
          <b data-tone={waiting !== undefined && waiting > 0 ? "bad" : undefined}>{waiting ?? "…"}</b>
          <small>{waiting === 1 ? "decision waiting" : "decisions waiting"}</small>
        </Link>
        <div className={styles.cell}>
          <span>Matches</span>
          <b>{matches}</b>
          <small>verified open today</small>
        </div>
        <Link href="/app/today?view=why-not" className={styles.cell}>
          <span>Screened out</span>
          <b>{screened ?? "…"}</b>
          <small>each with a reason</small>
        </Link>
        {brief === "Paused" ? (
          <Link href="/app/settings?section=brief" className={styles.cell}>
            <span>Brief</span>
            <b className={styles.word}>Paused</b>
            <small>resume it in Settings</small>
          </Link>
        ) : (
          <div className={styles.cell}>
            <span>Brief</span>
            <b className={styles.word}>{brief ?? "…"}</b>
            <small>{brief === "Delivered" ? "your latest brief" : "arrives once ready"}</small>
          </div>
        )}
      </div>
    </Panel>
  );
}
