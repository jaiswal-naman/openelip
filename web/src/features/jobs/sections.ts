/**
 * The job description split into the sections its own headings name (design 07, Description tab). The API gives plain
 * text, so this is a client parse of that text and nothing more: no words are added, dropped or changed, and every piece
 * keeps its place in the text in code points, so a requirement's span can still be marked inside it.
 */

/** A run of the text, `start` and `end` in code points (end exclusive), with the words shown for it. */
export type Block = { kind: "para" | "item"; start: number; end: number };

export type Section = {
  /** The heading as the posting writes it, without a trailing colon; "Introduction" for text before the first heading. */
  title: string;
  /** Where the section's body runs in the text, in code points. */
  start: number;
  end: number;
  blocks: Block[];
  /** The number of list items, shown beside the title in the section list. */
  items: number;
};

const BULLET = /^(?:[-*•·–—▪●◦]|\d{1,2}[.)])\s+/u;
const MAX_HEADING = 70;
const MAX_SECTIONS = 12;

type Line = { text: string; start: number; end: number };

/** The text's lines, each trimmed, with where its words start and end in code points. Empty lines are dropped. */
function linesOf(points: readonly string[]): Line[] {
  const lines: Line[] = [];
  let lineStart = 0;
  for (let index = 0; index <= points.length; index++) {
    if (index < points.length && points[index] !== "\n") continue;
    let start = lineStart;
    let end = index;
    while (start < end && /\s/u.test(points[start])) start++;
    while (end > start && /\s/u.test(points[end - 1])) end--;
    if (end > start) lines.push({ text: points.slice(start, end).join(""), start, end });
    lineStart = index + 1;
  }
  return lines;
}

/**
 * A heading is a short line of its own that does not end a sentence, starts with a capital, and is followed by more text:
 * "Your Expertise", "What you'll do:", "ABOUT US". A list item or a sentence never is.
 */
function isHeading(line: Line, next: Line | undefined): boolean {
  if (next === undefined) return false;
  const text = line.text;
  if (text.length > MAX_HEADING || BULLET.test(text)) return false;
  if (/[.!?,;]$/u.test(text)) return false;
  if (!/^\p{Lu}/u.test(text)) return false;
  return text.split(/\s+/u).length <= 9;
}

/** Blocks of a section: list items one per line, and paragraphs one per line. */
function blocksOf(lines: Line[], points: readonly string[]): Block[] {
  return lines
    .map((line): Block => {
      const marker = BULLET.exec(line.text);
      if (marker === null) return { kind: "para", start: line.start, end: line.end };
      return { kind: "item", start: line.start + Array.from(marker[0]).length, end: line.end };
    })
    .filter((block) => block.end > block.start && points.slice(block.start, block.end).join("").trim() !== "");
}

/**
 * The sections of a description. Text with no headings, or with so many short lines that headings cannot be told from
 * the rest, is one section, "Job description".
 */
export function splitSections(description: string): Section[] {
  const points = Array.from(description);
  const lines = linesOf(points);
  if (lines.length === 0) return [];

  const sections: { title: string; lines: Line[] }[] = [];
  let current: { title: string; lines: Line[] } = { title: "Introduction", lines: [] };
  lines.forEach((line, index) => {
    if (isHeading(line, lines[index + 1])) {
      if (current.lines.length > 0) sections.push(current);
      current = { title: line.text.replace(/\s*:$/u, ""), lines: [] };
    } else {
      current.lines.push(line);
    }
  });
  if (current.lines.length > 0) sections.push(current);

  const whole = (): Section[] => {
    const blocks = blocksOf(lines, points);
    return [{ title: "Job description", start: lines[0].start, end: lines[lines.length - 1].end, blocks, items: countItems(blocks) }];
  };
  if (sections.length <= 1 || sections.length > MAX_SECTIONS) return whole();

  return sections.map((section) => {
    const blocks = blocksOf(section.lines, points);
    return {
      title: section.title,
      start: section.lines[0].start,
      end: section.lines[section.lines.length - 1].end,
      blocks,
      items: countItems(blocks),
    };
  });
}

const countItems = (blocks: Block[]) => blocks.filter((block) => block.kind === "item").length;

/** The index of the section whose body holds the span, or -1 when none holds all of it. */
export function sectionOf(sections: Section[], span: { start: number; end: number }): number {
  return sections.findIndex((section) => span.start >= section.start && span.end <= section.end);
}
