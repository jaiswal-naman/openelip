"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { CrewMark } from "@/components/ui/CrewPlate";
import { Pill } from "@/components/ui/Pill";
import { CompanyBadge } from "@/components/ui/CompanyBadge";
import { Tag } from "@/components/ui/Tag";
import { CheckGlyph } from "@/components/icons/design";
import { WarningIcon } from "@/components/icons/icons";
import Link from "next/link";
import type { ReactNode } from "react";
import { LocalTime } from "@/components/ui/Viewer";
import { RecordStatusMenu } from "@/features/applications/RecordStatusMenu";
import { recorderQuery } from "@/features/recorder/queries";
import { useApi } from "@/lib/api/context";
import { describeFailure } from "@/lib/api/problems";
import { AGENT_ROLE_LABELS, CAMPAIGN_STAGE_LABELS, CLOSED_REASON_LABELS, PAUSE_LABELS, scamSignalText } from "@/lib/labels";
import { type PacketRecord, packetRecord } from "./approvals";
import { BudgetBar, ChecksMeter } from "./ChecksMeter";
import { CancelDialog } from "./CancelDialog";
import { type CampaignDetail, useCampaignControl, usePatchCampaign } from "./queries";
import styles from "./campaigns.module.css";
import head from "./header.module.css";

const usd = (value: string) => Number(value).toFixed(2);

type Cell = { label: string; value: ReactNode; alert?: boolean };

/** An agent in a strip cell (design .who): its mark and its name. */
function Who({ role }: { role: string }) {
  return (
    <span className={head.who}>
      <CrewMark role={role} />
      {AGENT_ROLE_LABELS[role] ?? role}
    </span>
  );
}

const PauseGlyph = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" focusable="false">
    <path d="M9 6v12M15 6v12" />
  </svg>
);

const ChevronGlyph = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M9 6l6 6-6 6" />
  </svg>
);

/**
 * The cells of the status strip: what the page says about where the campaign is, who drew the packet, how the Guardian's
 * checks came out, whether the person's approval waits, and the cost against the budget. Each cell comes from the campaign
 * or from the flight recorder's rows, and a cell with nothing true to say is left out.
 */
function statusCells(campaign: CampaignDetail, record: PacketRecord | null): Cell[] {
  const closed = campaign.stage === "closed";
  const waiting = campaign.pending_approvals.length > 0;
  const cells: Cell[] = [
    {
      label: "Stage",
      value:
        campaign.stage === "needs_you" ? (
          <Tag tone="bad" icon={<WarningIcon />}>
            {CAMPAIGN_STAGE_LABELS[campaign.stage]}
          </Tag>
        ) : (
          <Pill tone="stage">{CAMPAIGN_STAGE_LABELS[campaign.stage]}</Pill>
        ),
    },
  ];
  // Who has the next step: an agent, or no cell at all. When the person has it, the approval cell below says so.
  if (!closed && !waiting && campaign.next_step !== null) cells.push({ label: "Next step", value: <Who role={campaign.next_step.agent_role} /> });
  const drawnBy = campaign.packet === null ? undefined : campaign.steps.find((step) => step.step_key === "packet_draft" && step.status === "done");
  if (drawnBy !== undefined) cells.push({ label: "Drawn by", value: <Who role={drawnBy.agent_role} /> });
  if (record?.checks != null) {
    cells.push({
      label: "Checked by",
      value: (
        <>
          <Who role="guardian" />
          <ChecksMeter passed={record.checks.passed} total={record.checks.total} />
          <span className={head.small} aria-hidden="true">
            {record.checks.passed} of {record.checks.total} checks passed
          </span>
        </>
      ),
    });
  }
  if (waiting) {
    cells.push({
      label: "Your approval",
      alert: true,
      value: (
        <span className={head.wait}>
          <i className="live" aria-hidden="true" />
          Waiting for you
        </span>
      ),
    });
  } else if (campaign.packet?.status === "approved") {
    cells.push({
      label: "Your approval",
      value: (
        <>
          <Tag tone="ok" icon={<CheckGlyph />}>
            Approved
          </Tag>
          {record?.approvedAt != null && (
            <span className={head.small}>
              <LocalTime iso={record.approvedAt} />
            </span>
          )}
        </>
      ),
    });
  }
  cells.push({
    label: "Cost so far",
    value: (
      <>
        <span className={head.amount}>USD {usd(campaign.spent_usd)}</span>
        <BudgetBar spent={Number(campaign.spent_usd)} budget={Number(campaign.budget_usd)} />
        <span className={head.small}>of USD {usd(campaign.budget_usd)} budget</span>
      </>
    ),
  });
  return cells;
}

/**
 * The campaign's shared header (screens 09-15, CMP-07, GRD-07): breadcrumb, the company badge, the company in capitals over
 * the role, Review and approve when an approval waits, Pause or Resume and Cancel; then the status strip. The banners for a
 * budget or scam pause sit under it.
 */
export function CampaignHeader({ campaign, applicationId, onReview }: { campaign: CampaignDetail; applicationId: string | null; onReview?: () => void }) {
  const api = useApi();
  const control = useCampaignControl(campaign.id);
  const patch = usePatchCampaign(campaign.id);
  // The same rows the Timeline tab lists, so the header never asks for anything the page does not already load.
  const rows = useQuery(recorderQuery(api, campaign.id));
  const [budget, setBudget] = useState((Number(campaign.budget_usd) + 0.5).toFixed(2));
  const closed = campaign.stage === "closed";
  const paused = campaign.paused_at !== null;
  const next = !closed && campaign.pending_approvals.length === 0 ? campaign.next_step : null;
  // The one decision on this campaign comes first: Review and approve is the primary action, Pause and Cancel step back
  const review = !closed && onReview !== undefined && campaign.pending_approvals.length > 0;
  const company = campaign.job.company_name.trim() === "" ? "Company not stated" : campaign.job.company_name;
  const showLines = next !== null || campaign.pause_reason !== null || (closed && campaign.closed_reason !== null) || campaign.from_introduction || (campaign.introduction?.answer_due_at != null && campaign.introduction.employer_answer === null);

  async function raiseAndResume() {
    try {
      await patch.mutateAsync({ budget_usd: budget });
      await control.resume.mutateAsync();
    } catch {
      /* the error shows from the mutation state below */
    }
  }

  return (
    <div className={head.header}>
      <nav aria-label="Breadcrumb" className={head.crumb}>
        <Link href="/app/campaigns">Applications</Link>
        <ChevronGlyph />
        <span aria-current="page">{company}</span>
      </nav>
      <div className={head.head}>
        <div className={head.id}>
          <span className={head.badge}>
            {/* TODO(logo lane): pass the company's own logo once the campaign detail carries its same-origin URL */}
            <CompanyBadge name={company} logoUrl={campaign.job.company_logo_url ?? undefined} />
          </span>
          <div>
            <p className={`t-eyebrow ${head.eyebrow}`}>{company}</p>
            <h1 className={head.title}>{campaign.job.title}</h1>
          </div>
        </div>
        {!closed && (
          <div className={head.actions}>
            {review && (
              <Button variant="primary" size="sm" onPress={onReview}>
                <CheckGlyph />
                Review and approve
              </Button>
            )}
            {paused ? (
              campaign.pause_reason === "budget_exhausted" ? null : (
                <Button variant={review ? "secondary" : "primary"} size="sm" isPending={control.resume.isPending} onPress={() => control.resume.mutate()}>
                  {campaign.pause_reason === "scam_suspected" ? "Resume anyway" : "Resume"}
                </Button>
              )
            ) : (
              <Button variant="secondary" size="sm" isPending={control.pause.isPending} onPress={() => control.pause.mutate()}>
                <PauseGlyph />
                Pause
              </Button>
            )}
            <CancelDialog campaignId={campaign.id} stage={campaign.stage} variant="secondary" />
            {applicationId !== null && <RecordStatusMenu applicationId={applicationId} title={campaign.job.title} />}
          </div>
        )}
      </div>
      {showLines && (
        <div className={head.lines}>
          {next !== null && <span>{next.text}</span>}
          {campaign.pause_reason !== null && <Pill tone="warn">{PAUSE_LABELS[campaign.pause_reason]}</Pill>}
          {closed && campaign.closed_reason !== null && <span>{CLOSED_REASON_LABELS[campaign.closed_reason] ?? "Closed"}</span>}
          {campaign.from_introduction && <Tag>From an introduction</Tag>}
          {campaign.introduction !== null && campaign.introduction.answer_due_at !== null && campaign.introduction.employer_answer === null && (
            <span>
              The employer answers by <LocalTime iso={campaign.introduction.answer_due_at} />.
            </span>
          )}
        </div>
      )}
      <dl className={head.strip} aria-label="Campaign status">
        {statusCells(campaign, packetRecord(rows.data)).map((cell) => (
          <div key={cell.label} className={head.cell} data-alert={cell.alert || undefined}>
            <dt className={head.cellLabel}>{cell.label}</dt>
            <dd className={head.cellValue}>{cell.value}</dd>
          </div>
        ))}
      </dl>
      {campaign.pause_reason === "budget_exhausted" && !closed && (
        <div className={styles.banner} role="group" aria-label="Budget reached">
          <p>Paused: this campaign reached its USD {usd(campaign.budget_usd)} budget. Raise the budget and resume, or cancel.</p>
          <label className={styles.field}>
            <span className="t-card">New budget (USD)</span>
            <input className={styles.input} inputMode="decimal" value={budget} onChange={(event) => setBudget(event.target.value)} />
          </label>
          <div className={styles.row}>
            <Button variant="primary" size="sm" isPending={patch.isPending || control.resume.isPending} onPress={() => void raiseAndResume()}>
              Raise budget and resume
            </Button>
          </div>
        </div>
      )}
      {campaign.pause_reason === "scam_suspected" && !closed && (
        <div className={`${styles.banner} ${styles.bannerBad}`} role="group" aria-label="Possible scam">
          <p>Paused: this posting looks like a scam, so nothing was shared. Resume only if you are sure it is real.</p>
          <ul>
            {campaign.scam_signals.map((signal) => (
              <li key={`${signal.kind}:${signal.quote}`}>
                {scamSignalText(signal.kind)} The posting says: &ldquo;{signal.quote}&rdquo;
              </li>
            ))}
          </ul>
        </div>
      )}
      {campaign.pause_reason === "candidate" && !closed && <p>{campaign.pause_text ?? "You paused this campaign."}</p>}
      {(control.pause.error || control.resume.error || patch.error) && (
        <p role="alert" className={styles.problem}>
          {describeFailure(control.pause.error ?? control.resume.error ?? patch.error)}
        </p>
      )}
    </div>
  );
}
