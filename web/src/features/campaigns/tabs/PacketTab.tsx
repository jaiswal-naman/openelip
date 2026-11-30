"use client";

import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { Tab, TabList, TabPanel, Tabs } from "react-aria-components";
import { Button } from "@/components/ui/Button";
import { buttonClass } from "@/components/ui/buttonStyles";
import { CheckGlyph, ArrowRightGlyph } from "@/components/icons/design";
import { WarningIcon } from "@/components/icons/icons";
import { CrewMark } from "@/components/ui/CrewPlate";
import { Panel } from "@/components/ui/Panel";
import { segmentedClass } from "@/components/ui/Segmented";
import { ErrorState } from "@/components/ui/States";
import { Tag } from "@/components/ui/Tag";
import { LocalTime } from "@/components/ui/Viewer";
import { recorderQuery } from "@/features/recorder/queries";
import { safeHttpUrl } from "@/features/jobs/jobs";
import { packetFileUrl, useRecordApplied } from "@/features/tailor/queries";
import { useApi } from "@/lib/api/context";
import { describeFailure } from "@/lib/api/problems";
import { PACKET_QUESTION_LABELS } from "@/lib/labels";
import { ApprovalPanel } from "../ApprovalPanel";
import { type PacketRecord, packetRecord } from "../approvals";
import { ApprovedChip } from "../ApprovedChip";
import { type CampaignDetail, type PacketView, packetQuery } from "../queries";
import styles from "../campaigns.module.css";
import kit from "@/components/ui/kit.module.css";
import pk from "./packet.module.css";

// The approval and the submit kit are panels (.pn) whose content is not a plain Panel: a chip beside the title, a state colour
const kitPanel = kit.panel;
const kitHead = kit.panelHead;
const kitTitle = kit.panelTitle;

function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <span className={styles.row}>
      <Button
        size="sm"
        aria-label={label}
        onPress={() => {
          navigator.clipboard.writeText(text).then(
            () => setState("copied"),
            () => setState("failed"),
          );
        }}
      >
        Copy
      </Button>
      <span role="status" className="t-small">
        {state === "copied" ? "Copied" : state === "failed" ? "Could not copy. Select the text and copy it." : ""}
      </span>
    </span>
  );
}

/** One item of the packet, numbered in the order the employer's form asks it: the short note first, then the answers. */
type Item = { n: number; key: string; title: string; short: string; drafted: boolean; text: string };

// The short names of the blocked layout's answer switcher; any other question shows its own words.
const SHORT_LABELS: Record<string, string> = { cover_note: "Short note", why_role: "Why this role", relevant_experience: "Most relevant experience" };

function packetItems(data: PacketView): Item[] {
  const items: Item[] = [];
  if (data.cover_note !== null && data.cover_note !== "") {
    items.push({ n: 1, key: "cover_note", title: "Short note", short: "Short note", drafted: true, text: data.cover_note });
  }
  for (const answer of data.answers) {
    const title = PACKET_QUESTION_LABELS[answer.question_id] ?? answer.question;
    items.push({ n: items.length + 1, key: answer.question_id, title, short: SHORT_LABELS[answer.question_id] ?? title, drafted: answer.status === "drafted", text: answer.answer });
  }
  return items;
}

const removedLine = (count: number) =>
  count === 1 ? "1 drafted sentence was removed because your record does not support it." : `${count} drafted sentences were removed because your record does not support them.`;

const YOU_ANSWER_NOTE = "You fill these in on the employer's form; Scoutwell never answers pay, notice, start date or work authorisation for you.";

const PenGlyph = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M4 20h4L19 9l-4-4L4 16z" />
  </svg>
);

const BinGlyph = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </svg>
);

const ShieldGlyph = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M12 3.5l7 2.5v5.5c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6z" />
    <path d="M12 9v4M12 16h.01" />
  </svg>
);

/** The drafted answers, each with its number, its text and who drafted it; a Copy button once the kit is released. */
function DraftedList({ items, released }: { items: Item[]; released: boolean }) {
  if (items.length === 0) return <p className={pk.note}>Nothing in this packet was drafted from your record.</p>;
  return (
    <ul className={pk.qas} aria-label="Drafted from your record">
      {items.map((item) => (
        <li key={item.key} className={pk.qa}>
          <h3 className={pk.qaTitle}>
            <span className={pk.num} aria-hidden="true">
              {item.n}
            </span>
            {item.title}
          </h3>
          <p className={pk.answer}>{item.text}</p>
          <span className={pk.by}>
            <CrewMark role="writer" />
            Drafted by the Writer
            {released && <CopyButton text={item.text} label={item.key === "cover_note" ? "Copy the short note" : `Copy the answer to: ${item.title}`} />}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The questions only the person answers, on the employer's form. */
function YouAnswerList({ items }: { items: Item[] }) {
  return (
    <>
      <ol className={pk.yqs} aria-label="You answer these">
        {items.map((item) => (
          <li key={item.key} className={pk.yq}>
            <span className={pk.num} aria-hidden="true">
              {item.n}
            </span>
            <h3 className={pk.yqTitle}>{item.title}</h3>
            <Tag tone="accent" icon={<PenGlyph />}>
              You answer this
            </Tag>
          </li>
        ))}
      </ol>
      <p className={pk.note}>{YOU_ANSWER_NOTE}</p>
    </>
  );
}

/** The packet's mix and the Guardian's verdict (design "At a glance"): every number is counted from the packet itself. */
function AtAGlance({ items, record, removed }: { items: Item[]; record: PacketRecord | null; removed: number }) {
  const drafted = items.filter((item) => item.drafted).length;
  const yours = items.length - drafted;
  const checks = record?.checks ?? null;
  return (
    <Panel title="At a glance" sub={`${items.length} ${items.length === 1 ? "item" : "items"} in this packet`} slim delay={120}>
      <span className={pk.mix} role="img" aria-label={`${drafted} ${drafted === 1 ? "item" : "items"} drafted from your record, ${yours} you answer yourself`}>
        {items.map((item) => (
          <i key={item.key} data-on={item.drafted || undefined} />
        ))}
      </span>
      <ul className={pk.mixList}>
        <li>
          <i className={pk.dot} data-on aria-hidden="true" />
          Drafted from your record<b>{drafted}</b>
        </li>
        <li>
          <i className={pk.dot} aria-hidden="true" />
          You answer on the employer&apos;s form<b>{yours}</b>
        </li>
      </ul>
      {checks !== null && (
        <p className={pk.check} data-bad={checks.passed < checks.total || undefined}>
          {checks.passed < checks.total ? <WarningIcon /> : <CheckGlyph />}
          Guardian: {checks.passed} of {checks.total} checks passed
        </p>
      )}
      <p className={pk.note}>{removedLine(removed)}</p>
    </Panel>
  );
}

/** The packet's own two sub-tabs: what the Writer drafted and what the person answers. */
function PacketPanel({ items, released }: { items: Item[]; released: boolean }) {
  const drafted = items.filter((item) => item.drafted);
  const yours = items.filter((item) => !item.drafted);
  const [tab, setTab] = useState<"drafted" | "you">(drafted.length === 0 ? "you" : "drafted");
  return (
    <Panel
      title="Application packet"
      sub={`${items.length} ${items.length === 1 ? "item" : "items"}: ${drafted.length} drafted by the Writer from your record, ${yours.length} you answer yourself`}
      className={pk.main}
    >
      <Tabs selectedKey={tab} onSelectionChange={(key) => setTab(key === "you" ? "you" : "drafted")}>
        <TabList aria-label="Packet items" className={segmentedClass.list}>
          <Tab id="drafted" className={segmentedClass.item}>
            Drafted from your record<em className={segmentedClass.count}>{drafted.length}</em>
          </Tab>
          <Tab id="you" className={segmentedClass.item}>
            You answer these<em className={segmentedClass.count}>{yours.length}</em>
          </Tab>
        </TabList>
        <TabPanel id="drafted" style={{ marginTop: 14 }}>
          <DraftedList items={drafted} released={released} />
        </TabPanel>
        <TabPanel id="you" style={{ marginTop: 14 }}>
          {yours.length === 0 ? <p className={pk.note}>Every item was drafted from your record.</p> : <YouAnswerList items={yours} />}
        </TabPanel>
      </Tabs>
    </Panel>
  );
}

/**
 * The blocked packet (screen 13): the Guardian did not release it. A red-edged banner says so with the checks count, the
 * Approve button stays disabled, and the Timeline says why. Below, the drafted answers one at a time and what the person
 * answers on the employer's form.
 */
function BlockedPacket({ items, record, removed, onTimeline }: { items: Item[]; record: PacketRecord | null; removed: number; onTimeline: () => void }) {
  const drafted = items.filter((item) => item.drafted);
  const yours = items.filter((item) => !item.drafted);
  const [current, setCurrent] = useState(drafted[0]?.key ?? "");
  const checks = record?.checks ?? null;
  return (
    <>
      <section className={`${pk.blocked} rise`} aria-labelledby="blocked-heading">
        <span className={pk.blockIcon}>
          <ShieldGlyph />
        </span>
        <div className={pk.blockBody}>
          <h2 id="blocked-heading">The Guardian did not release this packet.</h2>
          <p>
            The Timeline says why.
            {checks !== null && ` ${checks.passed} of ${checks.total} checks passed.`}
          </p>
        </div>
        <div className={pk.blockSide}>
          <span className={pk.blockLabel}>
            Your approval
            <Tag tone="bad">Blocked</Tag>
          </span>
          <Button size="sm" variant="quiet" isDisabled>
            <CheckGlyph />
            Approve
          </Button>
          <Button size="sm" variant="primary" onPress={onTimeline}>
            <ArrowRightGlyph />
            See why on the Timeline
          </Button>
        </div>
      </section>
      <div className={pk.body}>
        <Panel title="Packet" sub="Drafted by the Writer" aside={<Tag tone="accent">{drafted.length} drafted</Tag>} delay={60} className={pk.main} style={{ flexBasis: 440, flexGrow: 1.6 }}>
          {drafted.length === 0 ? (
            <p className={pk.note}>Nothing in this packet was drafted from your record.</p>
          ) : (
            <Tabs selectedKey={current} onSelectionChange={(key) => setCurrent(String(key))}>
              <TabList aria-label="Drafted answers" className={segmentedClass.list}>
                {drafted.map((item, index) => (
                  <Tab key={item.key} id={item.key} className={segmentedClass.item}>
                    <span className={pk.num} aria-hidden="true" style={{ marginRight: 0, background: "none" }}>
                      {index + 1}
                    </span>
                    {item.short}
                  </Tab>
                ))}
              </TabList>
              {drafted.map((item) => (
                <TabPanel key={item.key} id={item.key} className={pk.single} style={{ marginTop: 14 }}>
                  <h3 className={pk.qaTitle}>{item.title}</h3>
                  <p className={pk.answer}>{item.text}</p>
                </TabPanel>
              ))}
            </Tabs>
          )}
          <p className={pk.removed}>
            <BinGlyph />
            {removedLine(removed)}
          </p>
        </Panel>
        <div className={pk.side}>
          <Panel title="You answer these" sub="On the employer's form" delay={120}>
            {yours.length === 0 ? (
              <p className={pk.note}>Every item was drafted from your record.</p>
            ) : (
              <ul className={pk.qas} aria-label="You answer these">
                {yours.map((item) => (
                  <li key={item.key} className={pk.yrow}>
                    <span>{item.title}</span>
                    <Tag>You answer this</Tag>
                  </li>
                ))}
              </ul>
            )}
            <p className={pk.note}>{YOU_ANSWER_NOTE}</p>
          </Panel>
        </div>
      </div>
    </>
  );
}

function EmptyPanel({ title, children, icon }: { title: string; children: ReactNode; icon: ReactNode }) {
  return (
    <section className={`${pk.empty} rise`} style={{ display: "flex", flexDirection: "column", border: "1px solid var(--line-soft)", borderRadius: "var(--r-panel)", background: "var(--surface)" }} aria-labelledby="packet-empty">
      <span className={pk.emptyArt}>{icon}</span>
      <h2 id="packet-empty" className={pk.emptyTitle}>
        {title}
      </h2>
      <p>{children}</p>
    </section>
  );
}

/**
 * The campaign's application packet (screen 09, CMP-03): the packet on the left in two sub-tabs (drafted from the record,
 * and "You answer these"); on the right the approval with one Approve packet, the submit kit once the Guardian released it,
 * and the packet at a glance. After approval the Approved chip lands once, then "Checking..." until the server has scheduled
 * or blocked the release. A blocked release is screen 13. The system never submits anything.
 */
export function PacketTab({
  campaign,
  applicationId,
  onApproved,
  onTimeline,
}: {
  campaign: CampaignDetail;
  applicationId: string | null;
  onApproved: () => void;
  onTimeline?: () => void;
}) {
  const api = useApi();
  const summary = campaign.packet;
  const packet = useQuery({ ...packetQuery(api, summary?.id ?? ""), enabled: summary !== null });
  const rows = useQuery(recorderQuery(api, campaign.id)); // the rows the Timeline lists: they hold when the approval was decided
  const [approved, setApproved] = useState(false);
  const applied = useRecordApplied(campaign.job.id, summary?.id ?? "");
  if (summary === null) {
    return (
      <EmptyPanel title="The packet is not ready yet" icon={<PenGlyph />}>
        The crew prepares it after the dossier.
      </EmptyPanel>
    );
  }
  if (packet.isError) return <ErrorState what="Could not load the packet." error={packet.error} onRetry={() => void packet.refetch()} />;
  const data = packet.data;
  const record = packetRecord(rows.data);
  const waiting = summary.approval_id !== null && campaign.pending_approvals.some((item) => item.id === summary.approval_id);
  const released = summary.action_status === "scheduled" || summary.action_status === "executed";
  const blocked = summary.action_status === "blocked";
  const checking = !waiting && !released && !blocked && (approved || summary.status === "approved" || summary.action_status === "awaiting_approval");
  // Signed: the chip is shown. It lands (animates) only for the approval made in this view, not for one already on the page.
  const signed = approved || summary.status === "approved" || released || checking;
  const posting = safeHttpUrl(campaign.job.apply_url);
  const approvedAt = record?.approvedAt;

  if (data === undefined) {
    return (
      <div className={pk.body} aria-busy="true">
        <p role="status" className="sr-only">
          Loading the packet...
        </p>
        <div className={pk.main} style={{ height: 420, borderRadius: "var(--r-panel)", background: "var(--surface-2)" }} />
        <div className={pk.side} style={{ height: 260, borderRadius: "var(--r-panel)", background: "var(--surface-2)" }} />
      </div>
    );
  }
  const items = packetItems(data);
  if (blocked) return <BlockedPacket items={items} record={record} removed={data.removed_sentences} onTimeline={onTimeline ?? (() => undefined)} />;

  return (
    <div className={pk.body}>
      <PacketPanel items={items} released={released} />
      <div className={pk.side}>
        {(waiting || signed) && (
          <section aria-labelledby="approval-heading" className={`${pk.approval} ${kitPanel}`} data-state={waiting && !approved ? "waiting" : "signed"} id="approval">
            <div className={kitHead}>
              <h2 id="approval-heading" className={kitTitle}>
                Your approval
              </h2>
              {signed ? <ApprovedChip landing={approved} /> : <Tag tone="bad">Waiting for you</Tag>}
            </div>
            {signed && approvedAt != null && (
              <p>
                You approved this packet <LocalTime iso={approvedAt} />.
              </p>
            )}
            {waiting && !approved && summary.approval_id !== null && (
              <>
                <p>After you approve, the Guardian decides whether to release your submit kit. The system never submits anything for you.</p>
                <ApprovalPanel
                  campaignId={campaign.id}
                  approvalId={summary.approval_id}
                  approveLabel="Approve packet"
                  onApproved={() => {
                    setApproved(true);
                    onApproved();
                  }}
                />
              </>
            )}
            {/* TODO(backend): the design offers Undo after approving the packet; there is no endpoint that takes an approval back. */}
            {(checking || (approved && !released)) && <p role="status">Checking...</p>}
          </section>
        )}

        {released && (
          <section aria-labelledby="kit-heading" className={`${kitPanel} rise`}>
            <div className={kitHead}>
              <h2 id="kit-heading" className={kitTitle}>
                Your submit kit
              </h2>
            </div>
            <div className={pk.kitLinks}>
              <a href={packetFileUrl(summary.id)} download className={buttonClass("secondary", "sm")}>
                Download the resume packet
              </a>
              {posting !== null && (
                <a href={posting} target="_blank" rel="noopener noreferrer nofollow" className={buttonClass("secondary", "sm")} aria-label={`Open the posting for ${campaign.job.title} (opens in a new tab)`}>
                  Open the posting
                </a>
              )}
            </div>
            <p className={pk.note}>The system never submits. Record Applied once you have.</p>
            {applicationId !== null || applied.isSuccess ? (
              <p role="status">Recorded as applied.</p>
            ) : (
              <div className={pk.actions}>
                <Button variant="primary" size="sm" isPending={applied.isPending} onPress={() => applied.mutate()}>
                  Record that I applied
                </Button>
              </div>
            )}
            {applied.error && (
              <p role="alert" className={styles.problem}>
                {describeFailure(applied.error)} Nothing was recorded.
              </p>
            )}
          </section>
        )}

        <AtAGlance items={items} record={record} removed={data.removed_sentences} />
      </div>
    </div>
  );
}
