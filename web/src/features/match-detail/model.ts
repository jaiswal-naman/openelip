import type { ConstraintCheck, EvidenceItem } from "@/features/matches/queries";

/** The four views of a match (design 04-match-detail), each a URL: `?tab=evidence&req=12`. */
export const TABS = ["overview", "evidence", "job", "constraints"] as const;
export type MatchTab = (typeof TABS)[number];

export function tabFromAddress(raw: string | null): MatchTab {
  return (TABS as readonly string[]).includes(raw ?? "") ? (raw as MatchTab) : "overview";
}

const REQUIREMENT_ID = /^\d{1,15}$/; // a requirement id is a bigint: anything else in ?req= is not one

/** The requirement the address names, if this match has it. An id that matches none selects nothing. */
export function requirementFromAddress(raw: string | null, evidence: EvidenceItem[]): number | null {
  if (raw === null || !REQUIREMENT_ID.test(raw)) return null;
  const id = Number(raw);
  return evidence.some((item) => item.requirement.id === id) ? id : null;
}

export type Verdict = EvidenceItem["verdict"];

/** The verdict's short class name in this feature's styles: met, part, not (not met), none (no evidence). */
export const VERDICT_KEY: Record<Verdict, "met" | "part" | "not" | "none"> = {
  met: "met",
  partly_met: "part",
  not_met: "not",
  no_evidence: "none",
};

/** One requirement as the page draws it: its number in posting order ("07") next to the API's own item. */
export type NumberedItem = { no: string; index: number; item: EvidenceItem };

/** Every requirement numbered in posting order. The number is the same on every tab, so "07" always means one item. */
export function numbered(evidence: EvidenceItem[]): NumberedItem[] {
  return evidence.map((item, index) => ({ no: String(index + 1).padStart(2, "0"), index, item }));
}

export type FitCounts = { total: number; met: number; partly: number; notMet: number; noEvidence: number };

/** How the required items stand, counted from the verdicts the API gave. Preferred items are not counted here. */
export function requiredFit(evidence: EvidenceItem[]): FitCounts {
  const required = evidence.filter((item) => item.requirement.importance === "required");
  const count = (verdict: Verdict) => required.filter((item) => item.verdict === verdict).length;
  return { total: required.length, met: count("met"), partly: count("partly_met"), notMet: count("not_met"), noEvidence: count("no_evidence") };
}

/** "of 9 met · 2 partly met · 1 with no evidence": only the parts that are not zero after the total. */
export function fitLine(fit: FitCounts): string {
  const parts = [`of ${fit.total} met`];
  if (fit.partly > 0) parts.push(`${fit.partly} partly met`);
  if (fit.notMet > 0) parts.push(`${fit.notMet} not met`);
  if (fit.noEvidence > 0) parts.push(`${fit.noEvidence} with no evidence`);
  return parts.join(" · ");
}

/** The meter's accessible name, with every number it draws. */
export function fitLabel(fit: FitCounts): string {
  return `${fit.met} ${fitLine(fit).replaceAll(" · ", ", ")}`.replace(/^(\d+) of (\d+) met/, "$1 of $2 required items met");
}

/** The constraints this job is checked against, and how many the posting lets us verify. */
export function constraintCounts(checks: ConstraintCheck[]): { verified: number; total: number } {
  return { verified: checks.filter((check) => check.state === "satisfied").length, total: checks.length };
}

const GAP_ORDER: Record<Verdict, number> = { not_met: 0, no_evidence: 1, partly_met: 2, met: 3 };

/** The required items not fully met, the furthest from met first (not met, no evidence, partly met), posting order within each. */
export function requiredGaps<T extends { item: EvidenceItem }>(items: T[]): T[] {
  return items
    .filter(({ item }) => item.requirement.importance === "required" && item.verdict !== "met")
    .sort((a, b) => GAP_ORDER[a.item.verdict] - GAP_ORDER[b.item.verdict]);
}

/** The first of the required gaps, else the first item: what the page selects before the person picks one. */
export function defaultSelection(evidence: EvidenceItem[]): number | null {
  const [gap] = requiredGaps(evidence.map((item) => ({ item })));
  return (gap?.item ?? evidence[0])?.requirement.id ?? null;
}
