"use client";

import { type ReactNode, useId } from "react";
import styles from "./settings.module.css";

/**
 * A choice of a few options drawn as one pill (design .sg / .so): native radio buttons in a fieldset, so the arrow keys,
 * the group's name and the checked state all come from the browser.
 */
export function Choice<T extends string>({
  label,
  labelledBy,
  value,
  options,
  onChange,
  disabled = false,
}: {
  /** The group's name, read by a screen reader; shown elsewhere (a row title or a label above), so it is not drawn here. */
  label: string;
  /** The id of the visible text that names the group, when there is one. */
  labelledBy?: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (next: T) => void;
  disabled?: boolean;
}) {
  const name = useId();
  return (
    <fieldset role="radiogroup" className={styles.choice} aria-labelledby={labelledBy} aria-label={labelledBy ? undefined : label} disabled={disabled}>
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <label key={option.value} className={styles.option} data-on={option.value === value || undefined}>
          <input type="radio" name={name} value={option.value} checked={option.value === value} onChange={() => onChange(option.value)} />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** An on/off switch (design .sw): a native checkbox with role="switch" and a hint under it, in the design's soft box. */
export function SwitchBox({
  label,
  checked,
  onChange,
  hint,
  disabled = false,
}: {
  label: ReactNode;
  checked: boolean;
  onChange: (next: boolean) => void;
  hint: ReactNode;
  disabled?: boolean;
}) {
  const hintId = useId();
  return (
    <div className={styles.switchBox}>
      <label className={styles.switch} data-on={checked || undefined}>
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          aria-describedby={hintId}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span className={styles.track} aria-hidden="true" />
        {label}
      </label>
      <p className={styles.hint} id={hintId}>
        {hint}
      </p>
    </div>
  );
}

export const LockGlyph = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon13}>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);

export const ChevronGlyph = ({ left = false }: { left?: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon15}>
    <path d={left ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
  </svg>
);
