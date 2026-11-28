import type { RecordFact } from "./api";

/**
 * How the Facts tab lays out the confirmed facts (design 16-your-record): each role is a card with the achievements and
 * projects the resume put under it; education, certifications, other facts and bullets with no role are cards of their
 * own; skills are chips in one card. Every fact keeps its display number, Record N.
 *
 * Record N is the fact's place among the confirmed facts in the order GET /v1/me/record returns them, which is the order
 * they were made, so it is stable while nothing earlier is removed or reworded.
 * TODO(backend): the agent's citations ("Record 5" in chat) are aliases numbered per chat session (chat/refs.py AliasTable),
 * not this ordinal, so the two can differ. A stable record number from the API, used by both, would make them match.
 */

export type Numbered = { fact: RecordFact; n: number };
export type FactCard = { head: Numbered; children: Numbered[] };
export type FactLayout = { cards: FactCard[]; skills: Numbered[] };

const EXPERIENCE = new Set(["role", "achievement", "project"]);
const EDUCATION = new Set(["education", "certification"]);

export function numberFacts(facts: RecordFact[]): Numbered[] {
  return facts.map((fact, index) => ({ fact, n: index + 1 }));
}

/** Roles first, each with its own bullets under it; then every other fact that is not a skill, in record order. */
export function layoutFacts(facts: RecordFact[]): FactLayout {
  const numbered = numberFacts(facts);
  const roles = new Set(numbered.filter(({ fact }) => fact.kind === "role").map(({ fact }) => fact.id));
  const underRole = (item: Numbered) => item.fact.kind !== "role" && item.fact.kind !== "skill" && item.fact.parent_fact_id !== null && roles.has(item.fact.parent_fact_id);

  const roleCards: FactCard[] = numbered
    .filter(({ fact }) => fact.kind === "role")
    .map((head) => ({ head, children: numbered.filter((item) => underRole(item) && item.fact.parent_fact_id === head.fact.id) }));
  const loose: FactCard[] = numbered.filter((item) => item.fact.kind !== "role" && item.fact.kind !== "skill" && !underRole(item)).map((head) => ({ head, children: [] }));
  return { cards: [...roleCards, ...loose], skills: numbered.filter(({ fact }) => fact.kind === "skill") };
}

/**
 * The cards dealt into `count` columns, each card to the column that is shortest so far (a masonry without a library).
 * Height is estimated from the words, which is enough to keep the columns even.
 */
export function intoColumns(cards: FactCard[], count: number): FactCard[][] {
  const columns: FactCard[][] = Array.from({ length: count }, () => []);
  const heights = new Array<number>(count).fill(0);
  const weight = (card: FactCard) => 2 + Math.ceil(card.head.fact.statement.length / 40) + card.children.reduce((sum, child) => sum + 1 + Math.ceil(child.fact.statement.length / 40), 0);
  for (const card of cards) {
    const shortest = heights.indexOf(Math.min(...heights));
    columns[shortest].push(card);
    heights[shortest] += weight(card);
  }
  return columns.filter((column) => column.length > 0);
}

export type Composition = { experience: number; skills: number; education: number; other: number };

/** The confirmed facts counted by the four groups the strip shows. */
export function composition(facts: RecordFact[]): Composition {
  const counts: Composition = { experience: 0, skills: 0, education: 0, other: 0 };
  for (const fact of facts) {
    if (EXPERIENCE.has(fact.kind)) counts.experience += 1;
    else if (fact.kind === "skill") counts.skills += 1;
    else if (EDUCATION.has(fact.kind)) counts.education += 1;
    else counts.other += 1;
  }
  return counts;
}

/** "Records 8 to 21" when the numbers run without a gap, else "14 skills". */
export function rangeLabel(items: Numbered[], noun: string): string {
  if (items.length === 0) return `No ${noun}`;
  if (items.length === 1) return `Record ${items[0].n}`;
  const first = items[0].n;
  const last = items[items.length - 1].n;
  return last - first === items.length - 1 ? `Records ${first} to ${last}` : `${items.length} ${noun}`;
}

/** The newest `created_at` among the facts, or null. */
export function latestAdded(facts: RecordFact[]): string | null {
  return facts.reduce<string | null>((latest, fact) => (latest === null || fact.created_at > latest ? fact.created_at : latest), null);
}
