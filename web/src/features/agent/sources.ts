/**
 * What an answer cited. The adapter turns each citation the API vouched for into a Markdown link ("[Decision 1](/app/…)"),
 * and escapes every bracket the model wrote, so an unescaped link with an internal address in a reply is always one of ours.
 */

export type Source = { label: string; href: string; kind: SourceKind };
export type SourceKind = "decision" | "job" | "fact" | "constraint";

const LINK = /(?<!\\)\[((Decision|Job|Record|Constraint) \d{1,4})\]\((\/[^)\s]*)\)/g;
const KINDS: Record<string, SourceKind> = { Decision: "decision", Job: "job", Record: "fact", Constraint: "constraint" };

/** The answer's sources, in the order they are first cited, each once. */
export function sourcesOf(markdown: string): Source[] {
  const seen = new Map<string, Source>();
  for (const match of markdown.matchAll(LINK)) {
    if (!seen.has(match[1])) seen.set(match[1], { label: match[1], href: match[3], kind: KINDS[match[2]] });
  }
  return [...seen.values()];
}

const KIND_WORDS: [SourceKind, string][] = [
  ["fact", "your record"],
  ["constraint", "your constraints"],
  ["decision", "your matches"],
  ["job", "open jobs"],
];

/** "answered from your record and your matches": what kinds of thing the answer cited, in plain words. */
export function answeredFrom(sources: Source[]): string {
  const kinds = new Set(sources.map((source) => source.kind));
  const words = KIND_WORDS.filter(([kind]) => kinds.has(kind)).map(([, word]) => word);
  if (words.length === 0) return "no sources cited";
  const list = words.length === 1 ? words[0] : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
  return `answered from ${list}`;
}
