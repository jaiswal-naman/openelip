import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRightGlyph, CheckGlyph } from "@/components/icons/design";
import { Button } from "@/components/ui/Button";
import { CREW_DUTIES, CrewMark } from "@/components/ui/CrewPlate";
import { Panel } from "@/components/ui/Panel";
import { Tag, type TagTone } from "@/components/ui/Tag";
import { LocalTime } from "@/components/ui/Viewer";
import { AGENT_ROLE_LABELS, STEP_STATUS_LABELS } from "@/lib/labels";
import type { CampaignDetail } from "../queries";
import styles from "./crew.module.css";

type Step = CampaignDetail["steps"][number];

const STEP_TONE: Record<string, TagTone> = { done: "ok", running: "accent", waiting: "warn", failed: "bad" };

const NOTHING_CHECKED = "Research finished: nothing on the company's own pages could be checked.";

/** What waits for the person, as the panel says it: the words, and the one action that opens the place to answer. */
export type CrewWaiting = { text: string; action: string; onOpen: () => void };

function ClockGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l2.5 2" />
    </svg>
  );
}

function CrossGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M7 7l10 10M17 7L7 17" />
    </svg>
  );
}

const STATUS_ICON: Record<string, ReactNode> = { done: <CheckGlyph size={12} />, waiting: <ClockGlyph />, failed: <CrossGlyph /> };

const baseOf = (step: Step) => step.step_key.split(":")[0];

/** Where a step's work can be read: the tab that holds it, or the job's page for the fit. */
function linkOf(step: Step, jobId: number | undefined): { href: string; label: string } | null {
  switch (baseOf(step)) {
    case "research":
      return { href: "?tab=dossier", label: "Open the dossier" };
    case "fit":
      return jobId === undefined ? null : { href: `/jobs/${jobId}`, label: "See the job's requirements" };
    case "packet_draft":
    case "packet":
      return { href: "?tab=packet", label: "Read the packet" };
    case "follow_up":
      return { href: "?tab=follow-ups", label: "Open the follow-ups" };
    case "interview_prep":
      return { href: "?tab=prep", label: "Open the prep" };
    default:
      return null;
  }
}

/** A waiting step that is an approval for the person (not a follow-up's quiet days): its card carries the review button. */
function waitsOnPerson(step: Step): boolean {
  if (step.status !== "waiting") return false;
  const base = baseOf(step);
  return base === "packet" || base === "packet_draft" || (base === "follow_up" && step.due_at === null);
}

function reviewLabel(step: Step, fallback: string): string {
  const base = baseOf(step);
  if (base === "packet" || base === "packet_draft") return "Review packet";
  if (base === "follow_up") return "Review follow-up";
  return fallback;
}

/**
 * The crew on this campaign (design 12-campaign-crew): a progress bar with one cell per step, then a card per step with the
 * agent's mark and duty, its state, what it produced or waits for, and a link to where its work can be read. When the person
 * has an approval waiting, the waiting card carries the one black action (or, if no card is waiting, a footer strip does).
 * The page refreshes every 15 seconds. A finished research step whose dossier holds no claim says so instead of "Company
 * dossier ready" (`dossierEmpty`). `jobId` adds the fit step's link to the job's requirements.
 */
export function CrewTab({ steps, waiting = null, dossierEmpty = false, jobId }: { steps: CampaignDetail["steps"]; waiting?: CrewWaiting | null; dossierEmpty?: boolean; jobId?: number }) {
  const title = "The crew on this campaign";
  const sub = "Each agent does one job; the Guardian checks every outside action";
  if (steps.length === 0) {
    return (
      <Panel title={title} sub={sub}>
        <p className={styles.empty}>The crew has not started yet.</p>
      </Panel>
    );
  }
  const done = steps.filter((step) => step.status === "done").length;
  const waitingCount = steps.filter((step) => step.status === "waiting").length;
  const failed = steps.filter((step) => step.status === "failed").length;
  const reviewStep = waiting === null ? undefined : steps.find(waitsOnPerson);
  const progress = [`${done} of ${steps.length} steps done`, waitingCount > 0 ? `${waitingCount} waiting` : "", failed > 0 ? `${failed} could not finish` : ""].filter(Boolean).join(", ");

  return (
    <Panel title={title} sub={sub}>
      <div className={styles.progress}>
        <span className={styles.cells} role="img" aria-label={progress}>
          {steps.map((step) => (
            <i key={step.step_key} data-status={step.status} />
          ))}
        </span>
        <b>
          {done} of {steps.length} done
        </b>
        {waitingCount > 0 && <Tag tone="warn">{waitingCount} waiting</Tag>}
        {failed > 0 && <Tag tone="bad">{failed} could not finish</Tag>}
      </div>
      <ul className={styles.grid} aria-label="Crew steps">
        {steps.map((step, index) => {
          const link = linkOf(step, jobId);
          const output = dossierEmpty && baseOf(step) === "research" && step.status === "done" ? NOTHING_CHECKED : step.text;
          const review = reviewStep === step && waiting !== null;
          return (
            <li key={step.step_key} className={styles.card} data-status={step.status} style={{ ["--rise-delay" as string]: `${40 + index * 50}ms` }}>
              <span className={styles.num} aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className={styles.who}>
                <CrewMark role={step.agent_role} />
                <b>{AGENT_ROLE_LABELS[step.agent_role] ?? step.agent_role}</b>
              </div>
              {CREW_DUTIES[step.agent_role] !== undefined && <p className={styles.duty}>{CREW_DUTIES[step.agent_role]}</p>}
              <span>
                <Tag tone={STEP_TONE[step.status] ?? "neutral"} icon={STATUS_ICON[step.status]}>
                  {STEP_STATUS_LABELS[step.status] ?? step.status}
                </Tag>
              </span>
              {step.todo !== null ? (
                <p className={styles.out} data-tone="todo">
                  To do: {step.text}
                </p>
              ) : (
                <p className={styles.out}>
                  {STATUS_ICON[step.status] !== undefined && <span className={styles.outIcon}>{STATUS_ICON[step.status]}</span>}
                  <span>{output}</span>
                </p>
              )}
              {step.status === "waiting" && step.due_at !== null && (
                <small className={styles.until}>
                  Waiting until <LocalTime iso={step.due_at} />
                </small>
              )}
              {review ? (
                <span className={styles.action}>
                  <Button variant="primary" size="sm" onPress={waiting.onOpen}>
                    <CheckGlyph size={14} />
                    {reviewLabel(step, waiting.action)}
                  </Button>
                </span>
              ) : (
                link !== null && (
                  <Link className={styles.link} href={link.href}>
                    {link.label} <ArrowRightGlyph />
                  </Link>
                )
              )}
            </li>
          );
        })}
      </ul>
      {waiting !== null && reviewStep === undefined && (
        <div className={styles.foot}>
          <p>{waiting.text}</p>
          <Button variant="primary" size="sm" onPress={waiting.onOpen}>
            {waiting.action}
          </Button>
        </div>
      )}
    </Panel>
  );
}
