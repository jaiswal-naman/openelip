"use client";

import Link from "next/link";
import { useState } from "react";
import { toneColor } from "@/components/charts/tones";
import { CompanyBadge } from "@/components/ui/CompanyBadge";
import { Tag } from "@/components/ui/Tag";
import { CONSTRAINT_KIND_LABELS, MATCH_REASON_LABELS } from "@/lib/labels";
import type { DecisionCounts, DecisionView, ReasonCode, TodayMatches } from "./queries";
import styles from "./views.module.css";
import {
  firstGap,
  mainReason,
  noEvidenceCount,
  notMet,
  PER_PAGE,
  pageButtons,
  type ReasonGroup,
  reasonGroups,
  reasonShort,
  reasonTone,
  rowsOf,
  screenedTotal,
} from "./whyNot";

type Choice = ReasonCode | "all";

/**
 * Today → Why not (design 03-today-why-not; MAT-06, DECISIONS 5): every role screened out on the day, grouped under every
 * reason that occurs. A donut and a button per group (counts from GET /v1/decisions/counts) filter a paginated list; each
 * row says what held the role back: the required item not met, the first item with no evidence, or the constraint that
 * removed it, with how many items the record has no evidence for. A role can carry more than one reason, so it can sit in
 * more than one group, exactly as the API's ?reason= filter lists it.
 */
export function TodayWhyNot({ rows, counts, run }: { rows: DecisionView[]; counts: DecisionCounts | undefined; run: TodayMatches["run"] }) {
  const groups = reasonGroups(counts, rows);
  const total = screenedTotal(counts, rows) ?? rows.length;
  const [picked, setPicked] = useState<Choice | null>(null);
  const [page, setPage] = useState(0);
  // The first group is open until the person picks one, as drawn; a pick that no longer occurs falls back to all.
  const choice: Choice = picked === null ? (groups[0]?.reason ?? "all") : picked !== "all" && !groups.some((g) => g.reason === picked) ? "all" : picked;

  if (total === 0 && rows.length === 0) {
    return <p className={styles.quiet}>{run === null ? "No match run has finished for this day yet." : "Nothing was held back on this day."}</p>;
  }

  const listed = rowsOf(rows, choice);
  const pages = Math.max(1, Math.ceil(listed.length / PER_PAGE));
  const current = Math.min(page, pages - 1);
  const shown = listed.slice(current * PER_PAGE, current * PER_PAGE + PER_PAGE);
  const group = groups.find((g) => g.reason === choice);
  const overlap = groups.reduce((sum, g) => sum + g.count, 0) > total;
  const pick = (next: Choice) => {
    setPicked(next);
    setPage(0);
  };

  const plural = (n: number) => `${n} ${n === 1 ? "role" : "roles"}`;
  const sub =
    choice === "all"
      ? `${plural(total)} across ${groups.length} ${groups.length === 1 ? "reason" : "reasons"}`
      : choice === "required_not_met"
        ? `${plural(group?.count ?? listed.length)} · in red, the required item that is not met`
        : choice === "weak_fit"
          ? `${plural(group?.count ?? listed.length)} · the first required item your record has no evidence for`
          : plural(group?.count ?? listed.length);
  // The run counts every role its constraints removed; the ledger stores only the best-ranked few of them.
  const filteredMore = choice === "hard_constraint" && run !== null && run.filtered > listed.length ? run.filtered : null;

  return (
    <div className={styles.whyNot}>
      <section className={`${styles.reasons} rise`} aria-labelledby="why-reasons">
        <h2 className={styles.panelTitle}>
          <span id="why-reasons">Screened out, by reason</span>
          <small>Choose a group to filter the list</small>
        </h2>
        <ReasonDonut groups={groups} total={total} choice={choice} />
        <div className={styles.groupButtons}>
          {groups.map((g) => (
            <button
              key={g.reason}
              type="button"
              className={styles.groupButton}
              aria-pressed={choice === g.reason}
              onClick={() => pick(choice === g.reason ? "all" : g.reason)}
              style={{ ["--c" as string]: toneColor(reasonTone(g.reason)) }}
            >
              <i aria-hidden="true" />
              <span className={styles.groupLabel}>{MATCH_REASON_LABELS[g.reason]}</span>
              <span className={styles.groupCount}>{g.count}</span>
              <span className={styles.meter} aria-hidden="true">
                <i style={{ width: `${total > 0 ? Math.min(100, (g.count / total) * 100) : 0}%` }} />
              </span>
            </button>
          ))}
        </div>
        {overlap && <p className={styles.note}>A role can carry more than one reason, so the groups add up to more than {total}.</p>}
        <button type="button" className={`${styles.showAll}`} aria-pressed={choice === "all"} onClick={() => pick("all")}>
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
            <path d="M4 6h16M7 12h10M10 18h4" />
          </svg>
          Show all {total}
        </button>
      </section>

      <section className={`${styles.list} rise`} style={{ ["--rise-delay" as string]: "60ms" }} aria-labelledby="why-list">
        <div className={styles.listHead}>
          <h2 className={styles.panelTitle}>
            <span id="why-list">{choice === "all" ? "All screened-out roles" : MATCH_REASON_LABELS[choice]}</span>
            <small>{sub}</small>
          </h2>
          <p className={styles.legend}>
            <i data-tone="bad" aria-hidden="true" />
            required, not met
            <i aria-hidden="true" />
            no evidence in your record
          </p>
        </div>
        {filteredMore !== null && (
          <p className={styles.note}>
            Your constraints removed {filteredMore} roles in the latest run; the ledger keeps the {listed.length} best-ranked.
          </p>
        )}
        <ul className={styles.rows}>
          {shown.map((row) => (
            <li key={`${row.decision_id ?? "job"}:${row.job.id}`}>
              <Row row={row} reason={choice === "all" ? mainReason(row) : choice} showGroup={choice === "all"} />
            </li>
          ))}
        </ul>
        <div className={styles.pager}>
          <span>
            {shown.length === 0 ? "0 roles" : `${current * PER_PAGE + 1}–${current * PER_PAGE + shown.length} of ${plural(listed.length)}`}
          </span>
          {pages > 1 && (
            <div className={styles.pages} role="group" aria-label="Pages">
              <button type="button" aria-label="Previous page" disabled={current === 0} onClick={() => setPage(current - 1)}>
                <Chevron back />
              </button>
              {pageButtons(pages, current).map((p, index) =>
                p === "gap" ? (
                  <span key={`gap-${index}`} aria-hidden="true">
                    …
                  </span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    aria-label={`Page ${p + 1}`}
                    aria-current={p === current ? "page" : undefined}
                    onClick={() => setPage(p)}
                  >
                    {p + 1}
                  </button>
                ),
              )}
              <button type="button" aria-label="Next page" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
                <Chevron />
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

const Chevron = ({ back = false }: { back?: boolean }) => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={back ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
  </svg>
);

/**
 * The donut of the groups (design .donut): one arc per reason that occurs, the chosen one bright and the rest dimmed, the
 * chosen group's count (or every screened-out role) in the middle. role="img" names every number.
 */
function ReasonDonut({ groups, total, choice }: { groups: ReasonGroup[]; total: number; choice: Choice }) {
  const R = 34;
  const C = 2 * Math.PI * R;
  const sum = groups.reduce((acc, g) => acc + g.count, 0);
  const chosen = groups.find((g) => g.reason === choice);
  const label = `${total} roles screened out: ${groups.map((g) => `${g.count} ${MATCH_REASON_LABELS[g.reason].toLowerCase()}`).join(", ")}`;
  const starts = groups.map((_, index) => groups.slice(0, index).reduce((acc, g) => acc + (g.count / sum) * C, 0));
  return (
    <div className={styles.donut}>
      <svg viewBox="0 0 96 96" width="140" height="140" role="img" aria-label={label}>
        <g transform="rotate(-90 48 48)">
          {sum === 0 && <circle r={R} cx="48" cy="48" fill="none" strokeWidth="10" className={styles.ringTrack} />}
          {groups.map((g, index) => {
            const length = (g.count / sum) * C;
            const drawn = groups.length > 1 ? Math.max(length - 2, 0.5) : length;
            return (
              <circle
                key={g.reason}
                r={R}
                cx="48"
                cy="48"
                fill="none"
                strokeWidth="10"
                strokeDasharray={`${drawn.toFixed(2)} ${(C - drawn).toFixed(2)}`}
                strokeDashoffset={(-starts[index]).toFixed(2)}
                style={{ stroke: toneColor(reasonTone(g.reason)), opacity: choice === "all" || choice === g.reason ? 1 : 0.18 }}
              />
            );
          })}
        </g>
        <text x="48" y="48" textAnchor="middle" fontSize="22" fontWeight="500" className={styles.donutValue}>
          {chosen?.count ?? total}
        </text>
        <text x="48" y="61" textAnchor="middle" fontSize="7.5" className={styles.donutCaption}>
          {chosen === undefined ? "screened out" : reasonShort(chosen.reason)}
        </text>
      </svg>
    </div>
  );
}

/** One screened-out role: its company mark (with the group's dot), title and company, what held it back, and the gap count. */
function Row({ row, reason, showGroup }: { row: DecisionView; reason: ReasonCode; showGroup: boolean }) {
  const company = row.job.company_name.trim() === "" ? "Company not stated" : row.job.company_name;
  const href = reason === "below_daily_cap" && row.decision_id !== null ? `/app/matches/${row.decision_id}` : `/jobs/${row.job.id}`;
  const scored = reason !== "not_scored" && !(row.outcome === "filtered" && row.gaps.length === 0);
  const blanks = noEvidenceCount(row);
  return (
    <Link href={href} className={styles.row} data-wide={reason === "not_scored" ? "" : undefined} title={row.job.title}>
      <span className={styles.rowBadge} style={{ ["--c" as string]: toneColor(reasonTone(reason)) }}>
        <CompanyBadge name={company} logoUrl={row.job.company_logo_url ?? undefined} />
        <i aria-hidden="true" />
      </span>
      <span className={styles.rowTitle}>
        <b>{row.job.title}</b>
        <small>
          {company}
          {showGroup && ` · ${MATCH_REASON_LABELS[reason]}`}
        </small>
      </span>
      {reason !== "not_scored" && <Why row={row} reason={reason} />}
      {reason === "not_scored" ? (
        <span className={styles.count}>
          <Tag>Not scored</Tag>
        </span>
      ) : scored ? (
        <span className={styles.count}>
          {row.gaps.length === 0 ? (
            "none listed"
          ) : (
            <>
              <b>{blanks}</b>no evidence
            </>
          )}
        </span>
      ) : (
        <span className={styles.count} />
      )}
    </Link>
  );
}

/** The one line that says what held the role back. */
function Why({ row, reason }: { row: DecisionView; reason: ReasonCode }) {
  if (row.outcome === "filtered" && row.constraint !== null) {
    const { kind, statement } = row.constraint;
    return (
      <span className={styles.why}>
        {CONSTRAINT_KIND_LABELS[kind]}: {statement === null ? "a constraint you have since removed or changed" : <>&ldquo;{statement}&rdquo;</>}
      </span>
    );
  }
  if (reason === "required_not_met") {
    const item = notMet(row);
    if (item !== null)
      return (
        <span className={styles.why}>
          <span className={styles.notMet}>
            <b>Not met:</b> {item}
          </span>
        </span>
      );
  }
  const gap = firstGap(row);
  if (gap !== null && (reason === "weak_fit" || reason === "below_daily_cap" || reason === "required_not_met")) {
    return <span className={styles.why}>{gap}</span>;
  }
  if (reason === "weak_fit" || reason === "below_daily_cap") return <span className={styles.why}>No items listed.</span>;
  return <span className={styles.why}>{MATCH_REASON_LABELS[reason]}</span>;
}
