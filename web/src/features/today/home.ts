import type { ChartTone } from "@/components/charts/tones";
import type { PendingApproval } from "@/features/campaigns/queries";
import type { DecisionView, MatchView } from "@/features/matches/queries";

type Reason = DecisionView["reason_codes"][number];

/**
 * A match's fit as Home draws it: required items met, of all required items (design "Fit across today's five"). Only the
 * evidence verdict "met" fills a cell; partly met and no evidence are "not yet shown in your record", never "missing".
 */
export function requiredFit(match: Pick<MatchView, "evidence">): { met: number; total: number } {
  const required = match.evidence.filter((item) => item.requirement.importance === "required");
  return { met: required.filter((item) => item.verdict === "met").length, total: required.length };
}

/** One colour per reason, the design's four first; a reason that occurs and is not listed here still gets a colour. */
const REASON_TONES: Partial<Record<Reason, ChartTone>> = {
  required_not_met: "red",
  weak_fit: "accent",
  not_scored: "grey",
  below_daily_cap: "green",
  hard_constraint: "amber",
  citation_unresolved: "violet",
  injection_suspected: "rose",
  job_closed: "ink",
  already_shown: "teal",
};
const SPARE_TONES: ChartTone[] = ["violet", "teal", "rose", "ink", "amber"];

export function reasonTone(reason: Reason, index: number): ChartTone {
  return REASON_TONES[reason] ?? SPARE_TONES[index % SPARE_TONES.length];
}

/** "Good morning." before noon, "Good afternoon." before 18:00, "Good evening." after, in the person's own time zone. */
export function greeting(now: Date, timeZone: string): string {
  let hour: number;
  try {
    hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone }).format(now));
  } catch {
    hour = now.getHours(); // a time zone the browser does not know
  }
  if (hour < 12) return "Good morning.";
  if (hour < 18) return "Good afternoon.";
  return "Good evening.";
}

/** "Saturday, Nov 28" for a local date ("2026-11-28"); the page shows it in capitals. Noon UTC, so no zone moves the day. */
export function homeDate(isoDate: string, locale = "en-US"): string {
  const date = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat(locale, { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" }).format(date);
}

/** The day before a local date, as a local date. */
export function previousDay(isoDate: string): string {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Suggested questions, written from the day's own data with no model call (REDESIGN_PLAN section 6): the best-fitting match,
 * a gap in the top match, and the screened-out count. Only questions the data can back are offered.
 */
export function suggestedQuestions(matches: MatchView[], screenedOut: number): string[] {
  const questions: string[] = [];
  if (matches.length > 1) questions.push("Which of today's matches fits my record best?");
  const gapped = matches.find((match) => {
    const fit = requiredFit(match);
    return fit.total > fit.met;
  });
  if (gapped !== undefined) questions.push(`What is missing from my record for ${gapped.job.company_name}?`);
  if (screenedOut > 0) questions.push(`Why were ${screenedOut} ${screenedOut === 1 ? "role" : "roles"} screened out?`);
  return questions;
}

const APPROVAL_TEXT: Record<string, string> = {
  submit_application: "Application packet is ready for review",
  send_follow_up: "A follow-up is waiting for your approval",
};

/** What a "Needs you" card says under the company (design: "Application packet is ready for review"). */
export function approvalLine(approval: Pick<PendingApproval, "kind">): string {
  return APPROVAL_TEXT[approval.kind] ?? "Waiting for your approval";
}

/** Where Review packet goes: the campaign's tab that shows what is being approved (DECISIONS 1: approve there, never here). */
export function approvalHref(approval: Pick<PendingApproval, "kind" | "campaign_id">): string | null {
  if (approval.campaign_id === null) return null;
  const tab = approval.kind === "send_follow_up" ? "follow-ups" : "packet";
  return `/app/campaigns/${approval.campaign_id}?tab=${tab}`;
}
