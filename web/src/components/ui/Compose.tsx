"use client";

import { type FormEvent, type KeyboardEvent, useId } from "react";
import { ArrowUpGlyph } from "../icons/design";
import kit from "./kit.module.css";

export type ComposeProps = {
  /** The field's label, read by screen readers (the design shows only the placeholder). */
  label: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  /** Called with the trimmed text when the person presses the send button or Enter (Shift+Enter is a new line). */
  onSubmit: (text: string) => void;
  sendLabel?: string;
  rows?: number;
};

/** The prompt box (design .compose): a borderless textarea and a round send button. Sends nothing when empty. */
export function Compose({ label, placeholder, value, onChange, onSubmit, sendLabel = "Send", rows = 2 }: ComposeProps) {
  const id = useId();
  const send = () => {
    const text = value.trim();
    if (text !== "") onSubmit(text);
  };
  return (
    <form
      className={kit.compose}
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        send();
      }}
    >
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <textarea
        id={id}
        rows={rows}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event: KeyboardEvent<HTMLTextAreaElement>) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            send();
          }
        }}
      />
      <button type="submit" className={kit.send} aria-label={sendLabel}>
        <ArrowUpGlyph />
      </button>
    </form>
  );
}
