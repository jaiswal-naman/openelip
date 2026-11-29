"use client";

import { useState } from "react";
import { Button as AriaButton } from "react-aria-components";
import { buttonClass } from "@/components/ui/buttonStyles";
import { Panel } from "@/components/ui/Panel";
import type { EvidenceItem } from "@/features/matches/queries";
import { IMPORTANCE_LABELS } from "@/lib/labels";
import { lineButton } from "./buttons";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";
import { type NumberedItem, type Verdict } from "./model";
import styles from "./matchDetail.module.css";
import { VerdictTag } from "./VerdictTag";

type Filter = "all" | Verdict;
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "met", label: "Met" },
  { id: "partly_met", label: "Partly met" },
  { id: "not_met", label: "Not met" },
  { id: "no_evidence", label: "No evidence" },
];

/**
 * Every requirement of the posting and the record's words for the one selected (design 04-match-detail, Evidence; MAT-03).
 * The list filters by verdict; a verdict that no requirement has is not offered. Previous and Next step through the whole
 * list in posting order.
 */
export function EvidenceTab({
  items,
  selected,
  onSelect,
  onJobText,
}: {
  items: NumberedItem[];
  selected: number | null;
  onSelect: (requirementId: number) => void;
  onJobText: () => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  if (items.length === 0) {
    return (
      <Panel title="Requirements and your evidence">
        <p className={styles.note}>No requirements were recorded for this match.</p>
      </Panel>
    );
  }
  const count = (id: Filter) => (id === "all" ? items.length : items.filter(({ item }) => item.verdict === id).length);
  const shown = filter === "all" ? items : items.filter(({ item }) => item.verdict === filter);
  const position = Math.max(0, items.findIndex(({ item }) => item.requirement.id === selected));
  const active = items[position];
  const step = (by: number) => onSelect(items[(position + by + items.length) % items.length].item.requirement.id);

  return (
    <Panel
      title="Requirements and your evidence"
      sub="Select a requirement, with a click, Enter or Space, to see where it is in the posting and in your resume."
      aside={
        <div className={styles.fseg} role="group" aria-label="Filter by verdict">
          {FILTERS.filter((entry) => entry.id === "all" || count(entry.id) > 0).map((entry) => (
            <button key={entry.id} type="button" aria-pressed={filter === entry.id} onClick={() => setFilter(entry.id)}>
              {entry.label} <em>{count(entry.id)}</em>
            </button>
          ))}
        </div>
      }
      className={styles.evidencePanel}
    >
      <div className={styles.md}>
        <ul className={styles.lst} aria-label="Requirements">
          {shown.map(({ no, item }) => (
            <li key={item.requirement.id}>
              <button
                type="button"
                className={styles.lr}
                aria-pressed={item.requirement.id === active.item.requirement.id}
                onClick={() => onSelect(item.requirement.id)}
              >
                <span className={styles.no}>{no}</span>
                <span className={styles.rq}>{item.requirement.text}</span>
                <VerdictTag verdict={item.verdict} />
              </button>
            </li>
          ))}
        </ul>
        <div className={styles.selbox} aria-live="polite">
          <Selected no={active.no} item={active.item} />
          <div className={styles.stepper}>
            <AriaButton className={lineButton()} onPress={() => step(-1)} aria-label="Previous requirement">
              <ChevronLeftIcon />
              Previous
            </AriaButton>
            <AriaButton className={lineButton()} onPress={() => step(1)} aria-label="Next requirement">
              Next
              <ChevronRightIcon />
            </AriaButton>
            <AriaButton className={`${buttonClass("secondary", "sm")} ${styles.push}`} onPress={onJobText}>
              In the job text
            </AriaButton>
          </div>
        </div>
      </div>
    </Panel>
  );
}

/** The selected requirement and the record's own words for it: each cited fact's quote and where it came from. */
export function Selected({ no, item, label = true }: { no: string; item: EvidenceItem; label?: boolean }) {
  return (
    <>
      <div className={styles.selhead}>
        <span className={styles.no}>{no}</span>
        {label && <span className={styles.lab2}>{IMPORTANCE_LABELS[item.requirement.importance]}</span>}
        <span className={styles.push}>
          <VerdictTag verdict={item.verdict} />
        </span>
      </div>
      <p className={styles.selText}>{item.requirement.text}</p>
      <span className={styles.lab2}>Your evidence</span>
      {item.verdict === "no_evidence" || item.record_citations.length === 0 ? (
        <span className={styles.q} data-empty>
          {item.verdict === "no_evidence" ? "No evidence in your record" : "No source was recorded"}
        </span>
      ) : (
        item.record_citations.map((citation) => (
          <span key={citation.fact_id} className={styles.q}>
            {`“${citation.quote}”`}
            <small>
              {citation.source === null ? "Added by you" : "From your resume"}
              {!citation.is_current && ", since changed in your record"}
            </small>
          </span>
        ))
      )}
    </>
  );
}
