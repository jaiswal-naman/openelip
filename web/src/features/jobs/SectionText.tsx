"use client";

import { type ReactNode, useEffect, useMemo, useRef } from "react";
import highlight from "@/ui/patterns/HighlightedText.module.css";
import styles from "./detail.module.css";
import type { Block, Section } from "./sections";

type Span = { start: number; end: number };

/**
 * One section of the posting, as paragraphs and list items, with a requirement's exact words marked in it (the same mark,
 * scroll and announcement as HighlightedText, FRONTEND_UI 4.2). `points` is `Array.from(description)`: spans count code
 * points, so the text is cut from code points, never from the string. Posting text is only ever rendered as text.
 */
export function SectionText({ points, section, span, callout }: { points: readonly string[]; section: Section; span: Span | null; callout?: number }) {
  const markRef = useRef<HTMLElement>(null);
  const marked = span !== null && span.start >= section.start && span.end <= section.end && span.start < span.end ? span : null;
  const key = marked === null ? null : `${marked.start}:${marked.end}`;

  useEffect(() => {
    if (key === null) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    markRef.current?.scrollIntoView(reduced ? { block: "nearest", behavior: "auto" } : { block: "center" });
  }, [key]);

  const groups = useMemo(() => groupBlocks(section.blocks), [section.blocks]);
  // Only the first piece of a mark (a mark may cross lines) carries the callout and the scroll target.
  const leadStart = marked === null ? null : (section.blocks.find((block) => block.end > marked.start && block.start < marked.end)?.start ?? null);

  const words = (block: Block): ReactNode => {
    const text = (from: number, to: number) => points.slice(from, to).join("");
    if (marked === null || marked.end <= block.start || marked.start >= block.end) return text(block.start, block.end);
    const from = Math.max(block.start, marked.start);
    const to = Math.min(block.end, marked.end);
    const lead = block.start === leadStart;
    return (
      <>
        {text(block.start, from)}
        {lead && <span className="sr-only">Cited: </span>}
        {lead && callout !== undefined && (
          <span className={highlight.callout} aria-hidden="true">
            {callout}
          </span>
        )}
        <mark ref={lead ? markRef : undefined} className={highlight.mark}>
          {text(from, to)}
        </mark>
        {text(to, block.end)}
      </>
    );
  };

  return (
    <>
      <div className={styles.desc}>
        <h3 className={styles.hd}>{section.title}</h3>
        {groups.map((group) =>
          group.kind === "para" ? (
            <p key={group.blocks[0].start}>{words(group.blocks[0])}</p>
          ) : (
            <ul key={group.blocks[0].start}>
              {group.blocks.map((block) => (
                <li key={block.start}>{words(block)}</li>
              ))}
            </ul>
          ),
        )}
      </div>
      <div role="status" aria-live="polite" className="sr-only">
        {key !== null && <span key={key}>Job sentence highlighted.</span>}
      </div>
    </>
  );
}

/** Paragraphs one by one, and runs of list items together, so each run is one list. */
function groupBlocks(blocks: Block[]): { kind: Block["kind"]; blocks: Block[] }[] {
  const groups: { kind: Block["kind"]; blocks: Block[] }[] = [];
  for (const block of blocks) {
    const last = groups.at(-1);
    if (block.kind === "item" && last?.kind === "item") last.blocks.push(block);
    else groups.push({ kind: block.kind, blocks: [block] });
  }
  return groups;
}
