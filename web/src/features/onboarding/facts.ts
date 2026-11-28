import { queryOptions } from "@tanstack/react-query";
import type { ChartTone } from "@/components/charts/tones";
import type { Api } from "@/lib/api/client";
import { unwrap } from "@/lib/api/errors";
import type { RecordFact } from "@/features/record/api";

const PAGE = 100; // the API's largest page
const MAX_PAGES = 5; // 500 facts is far more than any resume holds; past it the record page lists the rest

/**
 * Every fact the person has, of every status, in the order they were made (a parse's in resume order): the review needs the
 * decided ones too, to count them and to show them as confirmed or rejected. The key sits under "record", so every record
 * write refetches it.
 */
export function allFactsQuery(api: Api) {
  return queryOptions({
    queryKey: ["record", "facts", "all"] as const,
    queryFn: async ({ signal }) => {
      const facts: RecordFact[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < MAX_PAGES; page += 1) {
        let meta: Record<string, unknown> = {};
        const rows = await unwrap(
          api.GET("/v1/me/facts", { params: { query: { limit: PAGE, cursor } }, signal }).then((result) => {
            meta = result.data?.meta ?? {};
            return result;
          }),
        );
        facts.push(...rows);
        cursor = typeof meta.next_cursor === "string" ? meta.next_cursor : undefined;
        if (cursor === undefined) break;
      }
      return facts;
    },
  });
}

/** Where a fact stands in the review: waiting for the person, confirmed, fixed (replaced by their own words) or rejected. */
export type ReviewState = "pending" | "ok" | "fixed" | "no";

export function reviewState(fact: RecordFact): ReviewState {
  if (fact.status === "unconfirmed") return "pending";
  if (fact.status === "rejected") return "no";
  if (fact.status === "superseded") return "fixed";
  return fact.source === "candidate_edit" ? "fixed" : "ok";
}

/**
 * The facts the review shows: every one still waiting, and the decided ones read from this resume (a correction is a new
 * fact with no resume line, so its replaced original stands in for it, marked fixed). With no resume known, every fact
 * read from a resume.
 */
export function reviewFactsOf(facts: RecordFact[], documentId: string | null): RecordFact[] {
  return facts.filter((fact) => {
    if (fact.status === "unconfirmed") return true;
    if (fact.provenance === null) return false;
    return documentId === null || fact.provenance.document_id === documentId;
  });
}

// attributes.unverified is set by the parse for an item whose names or dates the code could not find in the cited lines
export const isUnverified = (fact: RecordFact) => fact.attributes.unverified === true;

export type FactTab = "experience" | "skills" | "education" | "other";
export const FACT_TABS: FactTab[] = ["experience", "skills", "education", "other"];
export const TAB_LABELS: Record<FactTab, string> = { experience: "Experience", skills: "Skills", education: "Education", other: "Other" };

export function tabOf(kind: RecordFact["kind"]): FactTab {
  if (kind === "role" || kind === "achievement" || kind === "project") return "experience";
  if (kind === "skill") return "skills";
  if (kind === "education" || kind === "certification") return "education";
  return "other";
}

export function parseTab(raw: string | null): FactTab | null {
  return (FACT_TABS as string[]).includes(raw ?? "") ? (raw as FactTab) : null;
}

const KIND_NAMES: Record<RecordFact["kind"], [string, string]> = {
  role: ["role", "roles"],
  achievement: ["achievement", "achievements"],
  project: ["project", "projects"],
  skill: ["skill", "skills"],
  education: ["education fact", "education facts"],
  certification: ["certification", "certifications"],
  other: ["other fact", "other facts"],
};

const counted = (n: number, kind: RecordFact["kind"]) => `${n} ${KIND_NAMES[kind][n === 1 ? 0 : 1]}`;

/** "2 roles and 5 achievements, in resume order.": what a tab holds, from the facts in it. */
export function tabNote(tab: FactTab, facts: RecordFact[]): string {
  if (facts.length === 0) return `No ${TAB_LABELS[tab].toLowerCase()} facts were read.`;
  const kinds = new Map<RecordFact["kind"], number>();
  for (const fact of facts) kinds.set(fact.kind, (kinds.get(fact.kind) ?? 0) + 1);
  const parts = [...kinds].map(([kind, n]) => counted(n, kind));
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0];
  return tab === "experience" ? `${list}, in resume order.` : `${list}.`;
}

/** The "What we read" donut: one slice per kind, in a fixed order and colour, with real counts only. */
const KIND_ORDER: { kind: RecordFact["kind"]; label: string; tone: ChartTone }[] = [
  { kind: "skill", label: "Skill", tone: "accent" },
  { kind: "achievement", label: "Achievement", tone: "violet" },
  { kind: "role", label: "Role", tone: "green" },
  { kind: "education", label: "Education", tone: "amber" },
  { kind: "project", label: "Project", tone: "teal" },
  { kind: "certification", label: "Certification", tone: "rose" },
  { kind: "other", label: "Other", tone: "grey" },
];

export function kindSlices(facts: RecordFact[]) {
  return KIND_ORDER.map(({ kind, label, tone }) => ({ label, tone, value: facts.filter((fact) => fact.kind === kind).length })).filter(
    (slice) => slice.value > 0,
  );
}
