"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { LocalTime } from "@/components/ui/Viewer";
import { useApi } from "@/lib/api/context";
import { changeLogQuery, type RecordEvent } from "./api";
import { ChevronGlyph } from "./glyphs";
import { constraintSubject, entityLabel, factKindLabel, factStatusLabel, operationLabel, originLabel, sourceLabel } from "./labels";
import styles from "./recordPage.module.css";

type Snapshot = Record<string, unknown> | null;
const text = (value: unknown) => (typeof value === "string" ? value : "");

/** "Changed salary floor", "Added fact": what happened, in words, to which part of the record. */
export function whatChanged(event: RecordEvent): string {
  if (event.status === "declined") return "Declined a proposed change";
  if (event.status === "expired") return "A proposed change expired";
  const snapshot: Snapshot = event.after ?? event.before;
  const subject = event.entity === "constraint" ? constraintSubject(text(snapshot?.kind)) : entityLabel(event.entity).toLowerCase();
  return `${operationLabel(event.operation)} ${subject}`;
}

/** One side of a change. A fact that was only confirmed or rejected has the same words before and after, so it shows its status instead. */
function side(event: RecordEvent, which: "before" | "after"): string {
  const snapshot: Snapshot = event[which];
  if (snapshot === null) return which === "before" ? "Did not exist" : "Removed";
  if (event.entity === "fact" && (event.operation === "confirm" || event.operation === "reject")) return factStatusLabel(text(snapshot.status));
  const words = text(snapshot.statement);
  return event.entity === "fact" ? `${factKindLabel(text(snapshot.kind))}: ${words}` : words;
}

/** Where the change came from: the resume for a fact it read, otherwise who made the change (REC-05). */
function whereFrom(event: RecordEvent): string {
  if (event.status === "declined" || event.status === "expired") return event.origin ? originLabel(event.origin) : "A proposal";
  if (event.entity === "fact" && (event.before?.source === "resume" || event.after?.source === "resume")) return sourceLabel("resume");
  return event.source ? sourceLabel(event.source) : "Unknown";
}

/** The dot before "What changed": green for a confirmation, red for a removal or a rejection, the accent for the rest. */
function tone(event: RecordEvent): "ok" | "bad" | undefined {
  if (event.status !== "applied") return undefined;
  if (event.operation === "confirm") return "ok";
  return event.operation === "remove" || event.operation === "reject" ? "bad" : undefined;
}

/** The change log in pages of 20, newest first; the record page reads it too, for the count on its tab. */
export function useChangeLog() {
  return useInfiniteQuery(changeLogQuery(useApi()));
}

/** Rows shown before a run of the same change on facts folds away ("+15 more confirmed facts"). */
const RUN_SHOWN = 3;
const RUN_MIN = RUN_SHOWN + 2;

type Run = { start: number; events: RecordEvent[]; label: string };

/** Consecutive changes to facts that read the same ("Confirmed fact", from your resume) are one run; reading a resume makes many. */
export function runsOf(events: RecordEvent[]): Run[] {
  const runs: Run[] = [];
  events.forEach((event, index) => {
    const label = `${whatChanged(event)}|${whereFrom(event)}`;
    const last = runs[runs.length - 1];
    if (last && event.entity === "fact" && last.events[0].entity === "fact" && last.label === label) last.events.push(event);
    else runs.push({ start: index, events: [event], label });
  });
  return runs;
}

/**
 * Every change to the record, newest first, with what it was before, what it became, where it came from and when
 * (REC-05). A long run of the same change to facts shows its first rows and folds the rest behind one button. The table
 * scrolls inside its panel with its head in view; Load more reads the next page.
 */
export function ChangeLog() {
  const log = useChangeLog();
  const [open, setOpen] = useState<Set<string>>(new Set());

  if (log.isError) return <ErrorState what="Could not load the change log." error={log.error} onRetry={() => void log.refetch()} />;
  if (!log.data) {
    return (
      <p role="status" className="muted">
        Loading the change log.
      </p>
    );
  }
  const events = log.data.pages.flatMap((page) => page.events);
  if (events.length === 0) return <EmptyState>Nothing has changed yet. Every change you make or confirm is listed here.</EmptyState>;

  return (
    <>
      <div className={styles.tblwrap} tabIndex={0} role="region" aria-label="Change log rows">
        <table className={styles.log}>
          <caption className="sr-only">Change log, newest first</caption>
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">What changed</th>
              <th scope="col">Before</th>
              <th scope="col">After</th>
              <th scope="col">Source</th>
            </tr>
          </thead>
          <tbody>
            {runsOf(events).flatMap((run) => {
              const key = run.events[0].id;
              const folds = run.events.length >= RUN_MIN && !open.has(key);
              const shown = folds ? run.events.slice(0, RUN_SHOWN) : run.events;
              const rows = shown.map((event) => <Row key={event.id} event={event} />);
              if (folds) {
                const hidden = run.events.length - RUN_SHOWN;
                rows.push(
                  <tr key={`${key}-more`} className={styles.more}>
                    <td colSpan={5}>
                      <Button size="sm" onPress={() => setOpen((current) => new Set(current).add(key))}>
                        <ChevronGlyph />+{hidden} more {whatChanged(run.events[0]).toLowerCase()}s
                      </Button>
                    </td>
                  </tr>,
                );
              }
              return rows;
            })}
          </tbody>
        </table>
      </div>
      {log.hasNextPage && (
        <div className={styles.logfoot}>
          <Button isPending={log.isFetchingNextPage} onPress={() => void log.fetchNextPage()}>
            Load more
          </Button>
        </div>
      )}
    </>
  );
}

function Row({ event }: { event: RecordEvent }) {
  return (
    <tr>
      <th scope="row" className={styles.w}>
        <LocalTime iso={event.created_at} />
      </th>
      <td>
        <span className={styles.dotc}>
          <i data-tone={tone(event)} aria-hidden="true" />
          {whatChanged(event)}
        </span>
      </td>
      <td className={`${styles.m} ${styles.words}`}>{side(event, "before")}</td>
      <td className={styles.words}>{side(event, "after")}</td>
      <td className={styles.m}>{whereFrom(event)}</td>
    </tr>
  );
}
