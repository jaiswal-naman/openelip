"use client";

import { useState } from "react";
import { IMPORTANCE_LABELS } from "@/lib/labels";
import styles from "./detail.module.css";
import type { Requirement } from "./types";

const GROUPS = ["required", "preferred"] as const;

/** How many cards show before "+N more": seven and the button fill four rows of two. */
export const FIRST_CARDS = 7;

/** The requirements in the order the page shows them: required first, then preferred, each in the posting's order. */
export function orderedRequirements(requirements: Requirement[]): Requirement[] {
  return GROUPS.flatMap((importance) => requirements.filter((requirement) => requirement.importance === importance));
}

/** The number each requirement carries on the page, in the order the list shows them: required first, then preferred. */
export function requirementNumbers(requirements: Requirement[]): Map<number, number> {
  return new Map(orderedRequirements(requirements).map((requirement, index) => [requirement.ordinal, index + 1]));
}

/**
 * A job's requirements as numbered cards (design 07 .rgrid), required first. Each card is a toggle that opens the posting
 * at the passage it quotes (FRONTEND_UI 4.2); one whose citation no longer resolves is shown as withheld and cannot be
 * selected, because there is nothing to highlight and the page never guesses a nearby sentence. After seven cards the rest
 * wait behind "+N more", so the tab stays one screen tall until the person asks for all of them.
 */
export function RequirementList({
  requirements,
  resolved,
  selected,
  onSelect,
  moreNote,
}: {
  requirements: Requirement[];
  /** The ordinals whose text is found at their span in the posting. */
  resolved: ReadonlySet<number>;
  selected: number | null;
  /** The ordinal pressed, or `null` when the selected one is pressed again. */
  onSelect: (ordinal: number | null) => void;
  /** Where the hidden ones sit in the posting ("listed under Your Expertise in the job description"), when one section holds them all. */
  moreNote?: (hidden: Requirement[]) => string | null;
}) {
  const ordered = orderedRequirements(requirements);
  const [all, setAll] = useState(() => ordered.length <= FIRST_CARDS + 1 || ordered.findIndex((r) => r.ordinal === selected) >= FIRST_CARDS);
  const shown = all ? ordered : ordered.slice(0, FIRST_CARDS);
  const hidden = ordered.slice(shown.length);
  const hiddenImportance = hidden.every((requirement) => requirement.importance === hidden[0]?.importance) ? hidden[0]?.importance : null;
  const note = hidden.length > 0 ? (moreNote?.(hidden) ?? null) : null;

  return (
    <ul className={`${styles.rgrid} ${all && ordered.length > FIRST_CARDS + 1 ? styles.rgridAll : ""}`}>
      {shown.map((requirement, index) => (
        <li key={requirement.id}>
          <RequirementItem
            requirement={requirement}
            number={index + 1}
            resolves={resolved.has(requirement.ordinal)}
            pressed={selected === requirement.ordinal}
            onPress={() => onSelect(selected === requirement.ordinal ? null : requirement.ordinal)}
          />
        </li>
      ))}
      {hidden.length > 0 && (
        <li>
          <button type="button" className={styles.more} onClick={() => setAll(true)}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span>
              <b>{[`+${hidden.length} more`, hiddenImportance, hidden.length === 1 ? "item" : "items"].filter(Boolean).join(" ")}</b>
              {note !== null && <>, {note}</>}
            </span>
          </button>
        </li>
      )}
    </ul>
  );
}

function RequirementItem({
  requirement,
  number,
  resolves,
  pressed,
  onPress,
}: {
  requirement: Requirement;
  number: number;
  resolves: boolean;
  pressed: boolean;
  onPress: () => void;
}) {
  // The importance is a word, so it is not shown by colour alone; the requirement's own words follow, as text.
  const words = (
    <>
      <span className={styles.no} aria-hidden="true">
        {String(number).padStart(2, "0")}
      </span>
      <span className={styles.rtext}>
        <small className={styles[requirement.importance]}>{IMPORTANCE_LABELS[requirement.importance]}</small>
        <span className={styles.words}>{requirement.text}</span>
        {!resolves && <span className={styles.reason}>Withheld: citation did not resolve</span>}
      </span>
    </>
  );

  if (!resolves) return <div className={`${styles.rc} ${styles.withheld}`}>{words}</div>;
  return (
    <button type="button" className={styles.rc} aria-pressed={pressed} onClick={onPress} title="Show these words in the job description">
      {words}
    </button>
  );
}
