"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useId, useState } from "react";
import { CheckGlyph } from "@/components/icons/design";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { Tag } from "@/components/ui/Tag";
import { autonomyQuery } from "@/features/autonomy/queries";
import { describeFailure } from "@/lib/api/problems";
import { useApi } from "@/lib/api/context";
import { reasonText } from "@/lib/labels";
import { useViewer } from "@/lib/viewer";
import { ApprovalPanel } from "../ApprovalPanel";
import { ApprovedChip } from "../ApprovedChip";
import { type CampaignDetail, type FollowUp, usePatchCampaign, useUndo } from "../queries";
import { clockTime } from "../time";
import { UndoCountdown } from "../UndoCountdown";
import campaign from "../campaigns.module.css";
import styles from "./followUps.module.css";

const TOAST_MS = 10_000;
// The quiet-days strip draws one cell per day up to this many; the number above it is always exact.
const MAX_DAY_CELLS = 30;

const ENDED: Record<string, string> = { rejected: "Skipped", cancelled: "Undone", blocked: "Blocked", failed: "Failed", expired: "Expired" };
const ENDED_BAD = new Set(["blocked", "failed"]);

/** How a follow-up that is no longer waiting ended, with the server's reason in words when there is one. */
function endedText(item: FollowUp): string {
  const head = ENDED[item.status] ?? item.status;
  const why = item.outcome_text ?? (item.outcome_code !== null && item.status !== "rejected" ? reasonText(item.outcome_code) : "");
  return why === "" ? head : `${head}: ${why}`;
}

const Glyph = ({ d }: { d: string[] }) => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d.map((path) => (
      <path key={path} d={path} />
    ))}
  </svg>
);
const MAIL = ["M4.5 6.5h15v11h-15z", "M4.5 7l7.5 6 7.5-6"];
const CLOCK = ["M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16z", "M12 8v4l2.5 2"];
const SEND = ["M4 12l16-7-6 16-3-6.5z"];
const APPROVE = ["M5 12.5l4.5 4.5L19 7.5"];
const UNDO = ["M9 14L4 9l5-5", "M4 9h10.5a5.5 5.5 0 0 1 0 11H11"];

function AddressForm({ campaign: data, onDays }: { campaign: CampaignDetail; onDays: (days: string) => void }) {
  const patch = usePatchCampaign(data.id);
  const ids = { address: useId(), days: useId() };
  const [address, setAddress] = useState(data.follow_up_email ?? "");
  const [days, setDays] = useState(String(data.follow_up_after_days));
  const [saved, setSaved] = useState(false);
  function save() {
    setSaved(false);
    patch.mutate({ follow_up_email: address.trim() === "" ? null : address.trim(), follow_up_after_days: Number(days) }, { onSuccess: () => setSaved(true) });
  }
  return (
    <Panel
      title="Where follow-ups go"
      className={styles.formPanel}
      delay={60}
      aside={
        saved ? (
          <span role="status">
            <Tag tone="ok" icon={<CheckGlyph size={13} />}>
              Saved
            </Tag>
          </span>
        ) : undefined
      }
    >
      <div className={styles.form}>
        <p>Type the hiring contact&apos;s email address yourself. Follow-ups go only to this address, and replies come to you, not to the system.</p>
        <div className={styles.fields}>
          <div className={`${styles.field} ${styles.grow}`}>
            <label htmlFor={ids.address}>Follow-up address</label>
            <input
              id={ids.address}
              className={styles.input}
              type="email"
              autoComplete="off"
              value={address}
              onChange={(event) => {
                setAddress(event.target.value);
                setSaved(false);
              }}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor={ids.days}>Quiet days before a follow-up</label>
            <div className={styles.daysRow}>
              <input
                id={ids.days}
                className={`${styles.input} ${styles.days}`}
                type="number"
                min={1}
                max={60}
                value={days}
                onChange={(event) => {
                  setDays(event.target.value);
                  onDays(event.target.value);
                  setSaved(false);
                }}
              />
              <span>days</span>
            </div>
          </div>
        </div>
        <div>
          <Button size="sm" variant="primary" isPending={patch.isPending} onPress={save}>
            <CheckGlyph size={14} />
            Save
          </Button>
        </div>
        {patch.error && (
          <p role="alert" className={styles.problem}>
            {describeFailure(patch.error)} Nothing was saved.
          </p>
        )}
      </div>
    </Panel>
  );
}

/**
 * How a follow-up runs, as five steps: the address the person types, the quiet days, the draft, the person's approval and the
 * undo window (GRD-04). The undo window's length is the person's own setting (`GET /v1/autonomy`); until it loads, or if it
 * cannot, the step says what the window does without a number.
 */
function HowItRuns({ hasAddress, days }: { hasAddress: boolean; days: string }) {
  const api = useApi();
  const autonomy = useQuery(autonomyQuery(api));
  const n = Math.max(0, Math.floor(Number(days) || 0));
  const minutes = autonomy.data?.undo_window_minutes;
  return (
    <Panel title="How it runs" sub="For this campaign" className={styles.flowPanel} delay={120}>
      <ol className={styles.flow} aria-label="How a follow-up runs">
        <li data-done={hasAddress || undefined}>
          <span className={styles.tic}>{hasAddress ? <Glyph d={APPROVE} /> : <Glyph d={MAIL} />}</span>
          <div>
            <b>Add the hiring contact&apos;s address</b>
            <small>Typed by you</small>
          </div>
        </li>
        <li>
          <span className={styles.tic}>
            <Glyph d={CLOCK} />
          </span>
          <div>
            <b>
              {n} quiet {n === 1 ? "day" : "days"}
            </b>
            {n > 0 && (
              <span className={styles.quiet} role="img" aria-label={`${n} quiet ${n === 1 ? "day" : "days"} before a follow-up`}>
                {Array.from({ length: Math.min(n, MAX_DAY_CELLS) }, (_, index) => (
                  <i key={index} />
                ))}
              </span>
            )}
          </div>
        </li>
        <li>
          <span className={styles.tic}>
            <Glyph d={SEND} />
          </span>
          <div>
            <b>The agents draft a follow-up</b>
            <small>At most two follow-ups are sent for one campaign</small>
          </div>
        </li>
        <li>
          <span className={styles.tic}>
            <Glyph d={APPROVE} />
          </span>
          <div>
            <b>You approve it</b>
            <small>Nothing is sent without your approval</small>
          </div>
        </li>
        <li>
          <span className={styles.tic}>
            <Glyph d={UNDO} />
          </span>
          <div>
            <b>{minutes === undefined ? "An undo window" : `${minutes} ${minutes === 1 ? "minute" : "minutes"} to undo`}</b>
            <small>After you approve, you can undo it before it sends</small>
          </div>
        </li>
      </ol>
    </Panel>
  );
}

function DraftView({ followUp }: { followUp: FollowUp }) {
  return (
    <div className={campaign.stack}>
      <dl className={campaign.defs}>
        <dt>To</dt>
        <dd>{followUp.to} (you typed)</dd>
        <dt>Subject</dt>
        <dd>{followUp.subject}</dd>
      </dl>
      <p className={campaign.draft}>{followUp.body}</p>
    </div>
  );
}

/**
 * Follow-ups (CMP-04, design 15-campaign-follow-ups): the address the person types and the quiet days beside how a follow-up
 * runs (address, quiet days, draft, approval, undo window); then each draft as a row with Approve, Edit and Skip, the undo
 * window with its countdown, and how each one ended. An approved follow-up carries the black Approved chip; it lands once, in
 * the row the person has just approved. Nothing is sent without the person's approval.
 */
export function FollowUpsTab({ campaign: data, offsetMs, onApproved }: { campaign: CampaignDetail; offsetMs: number; onApproved: () => void }) {
  const viewer = useViewer();
  const undo = useUndo();
  const [days, setDays] = useState(String(data.follow_up_after_days));
  const [toast, setToast] = useState<number | null>(null); // the action id whose "sends at" toast shows
  const [justApproved, setJustApproved] = useState<number | null>(null); // the action id whose chip lands now
  useEffect(() => {
    if (toast === null) return;
    const timer = window.setTimeout(() => setToast(null), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);
  const toasted = data.follow_ups.find((item) => item.action_id === toast && item.status === "scheduled" && item.undo_until !== null);
  const noteText =
    data.follow_up_email === null
      ? "Add the hiring contact's address and the agents will draft a follow-up after the quiet days. At most two follow-ups are sent for one campaign."
      : `No follow-up has been drafted yet. One is drafted after the quiet days. Current address: ${data.follow_up_email}.`;

  return (
    <div className={styles.page}>
      <div className={styles.row}>
        <div className={styles.column}>
          {data.follow_ups.length > 0 && (
            <Panel title="Follow-ups" sub="Each one waits for your approval, then for the undo window, before it sends" delay={180}>
              <ul className={campaign.rows} aria-label="Follow-ups">
                {data.follow_ups.map((item) => {
                  const sent = item.status === "scheduled" || item.status === "executed";
                  // Approved in this view and the server has not caught up yet: the chip is already there, the buttons are gone.
                  const settling = justApproved === item.action_id && item.status === "awaiting_approval";
                  const waiting = item.status === "awaiting_approval" && item.approval_id !== null && !settling;
                  return (
                    <li key={item.action_id} className={campaign.item}>
                      <div className={campaign.itemHead}>
                        <h3 className="t-card">Follow-up {item.step_key?.split(":")[1]?.split(".")[0] ?? ""}</h3>
                        {waiting && <span className={campaign.needsYou}>Waiting for you</span>}
                        {(sent || settling) && <ApprovedChip landing={justApproved === item.action_id} />}
                      </div>
                      {waiting && item.approval_id !== null ? (
                        <>
                          <DraftView followUp={item} />
                          <ApprovalPanel
                            campaignId={data.id}
                            approvalId={item.approval_id}
                            draft={{ subject: item.subject ?? "", body: item.body ?? "" }}
                            approveLabel="Approve"
                            declineLabel="Skip"
                            onApproved={(result) => {
                              setToast(result.actionId);
                              setJustApproved(result.actionId);
                              onApproved();
                            }}
                          />
                        </>
                      ) : sent || settling ? (
                        <>
                          <DraftView followUp={item} />
                          {sent ? <UndoCountdown followUp={item} offsetMs={offsetMs} /> : <p role="status">Checking...</p>}
                        </>
                      ) : (
                        <>
                          {item.body !== null && <DraftView followUp={item} />}
                          <p className={campaign.ended} data-tone={ENDED_BAD.has(item.status) ? "bad" : "muted"}>
                            {endedText(item)}
                          </p>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className={styles.note}>
                At most two follow-ups are sent for one campaign. {data.follow_up_email !== null && <>Current address: {data.follow_up_email}.</>}
              </p>
            </Panel>
          )}
          <AddressForm campaign={data} onDays={setDays} />
        </div>
        <HowItRuns hasAddress={data.follow_up_email !== null} days={days} />
      </div>
      {data.follow_ups.length === 0 && <p className={styles.note}>{noteText}</p>}
      {toasted !== undefined && toasted.undo_until !== null && (
        <div role="status" className={campaign.notice}>
          <span>Sends at {clockTime(toasted.undo_until, viewer.locale)}. </span>
          <Button size="sm" isPending={undo.isPending} onPress={() => undo.mutate(toasted.action_id)}>
            Undo
          </Button>
        </div>
      )}
    </div>
  );
}
