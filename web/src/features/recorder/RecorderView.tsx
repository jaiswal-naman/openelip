"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { CheckGlyph } from "@/components/icons/design";
import { Button } from "@/components/ui/Button";
import { Cite } from "@/components/ui/Cite";
import { crewInitials } from "@/components/ui/CrewPlate";
import kit from "@/components/ui/kit.module.css";
import { LinkButton } from "@/components/ui/LinkButton";
import { Pill } from "@/components/ui/Pill";
import { StatTile, StatTiles } from "@/components/ui/StatTile";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Tag } from "@/components/ui/Tag";
import { LocalTime } from "@/components/ui/Viewer";
import { useApi } from "@/lib/api/context";
import { ACTION_STATUS_LABELS, ACTION_TYPE_LABELS, AGENT_ROLE_LABELS, CHECK_KIND_LABELS, POLICY_DECISION_LABELS, reasonText } from "@/lib/labels";
import { blockedReasonCode, recordedSummary, recorderEntryQuery, recorderQuery, recorderRunQuery, type RecorderRow } from "./queries";
import styles from "./recorder.module.css";

const KIND_LABELS: Record<RecorderRow["kind"], string> = {
  model_call: "Model call",
  tool_call: "Tool call",
  state_change: "State change",
  outside_action: "Outside action",
};

const usd = (value: string) => `USD ${Number(value).toFixed(6)}`;

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Entry({ id }: { id: number }) {
  const api = useApi();
  const entry = useQuery(recorderEntryQuery(api, id));
  const draft = entry.data?.payload;
  const to = typeof draft?.to === "string" ? draft.to : null;
  if (entry.isPending)
    return (
      <p role="status" className="muted">
        Loading the step...
      </p>
    );
  if (entry.isError) return <ErrorState what="Could not load this step." error={entry.error} onRetry={() => void entry.refetch()} />;
  const data = entry.data;
  // The Guardian runs its checks when an action is proposed and again before it is released, so one step can carry several
  // rounds. The latest verdict of each check is the one that decided (checks arrive oldest first).
  const latestChecks = [...new Map(data.checks.map((check) => [check.check, check])).values()];
  const checkRounds = Math.max(0, ...latestChecks.map((kind) => data.checks.filter((check) => check.check === kind.check).length));
  const tasks = [...new Set(data.model_calls.map((call) => call.task))];
  const tone = OUTCOME_TONE[data.status];
  return (
    <article className={styles.stack} aria-label="Selected step">
      <h2 className={styles.who}>
        <span className={styles.whoMark} aria-hidden="true">
          {crewInitials(data.agent_role)}
        </span>
        <span>
          <small>{AGENT_ROLE_LABELS[data.agent_role] ?? data.agent_role}</small>
          <b>{recordedSummary(data)}</b>
        </span>
      </h2>
      <dl className={styles.kv}>
        <Fact label="Proposed">
          <LocalTime iso={data.created_at} />
        </Fact>
        <Fact label="Kind">{KIND_LABELS[data.kind]}</Fact>
        {data.action_type !== null && <Fact label="Action">{ACTION_TYPE_LABELS[data.action_type] ?? data.action_type}</Fact>}
        <Fact label="Cost">
          <span className={styles.figure}>{usd(data.cost_usd)}</span>
        </Fact>
        {tasks.length > 0 && (
          <Fact label="Model">
            {tasks.map((task) => (
              <Cite key={task} href="/control/costs" label={`${task}, in Costs`}>
                <span className={styles.figure}>{task}</span>
              </Cite>
            ))}
          </Fact>
        )}
        {to !== null && <Fact label="To">{to} (you typed)</Fact>}
        {data.policy_decision !== null && <Fact label="Policy decision">{POLICY_DECISION_LABELS[data.policy_decision] ?? data.policy_decision}</Fact>}
        <Fact label="Outcome">
          <Tag tone={tone ?? "neutral"} icon={tone === "ok" ? <CheckGlyph size={12} /> : undefined}>
            {ACTION_STATUS_LABELS[data.status] ?? data.status}
          </Tag>
          {data.outcome_code !== null && <span className="sr-only">: </span>}
          {data.outcome_code !== null && <span>{reasonText(data.outcome_code)}</span>}
        </Fact>
      </dl>
      {data.payload !== null && typeof data.payload.body === "string" && (
        <details className={styles.details}>
          <summary>Show the draft</summary>
          {typeof data.payload.subject === "string" && <p className="t-card">{data.payload.subject}</p>}
          <p className={styles.draft}>{data.payload.body}</p>
        </details>
      )}
      {latestChecks.length > 0 && (
        <section aria-labelledby="checks-heading" className={styles.checks}>
          <h3 id="checks-heading" className="t-card">
            Guardian checks
          </h3>
          {checkRounds > 1 && <p className="t-small muted">Checked {checkRounds} times on this step. The latest verdict of each check is shown.</p>}
          <div className={kit.tableWrap}>
            <table className={kit.table}>
              <caption className="sr-only">Guardian checks and their verdicts</caption>
              <thead>
                <tr>
                  <th scope="col">Check</th>
                  <th scope="col">Verdict</th>
                  <th scope="col">Why</th>
                </tr>
              </thead>
              <tbody>
                {latestChecks.map((check) => (
                  <tr key={check.id}>
                    <th scope="row">{CHECK_KIND_LABELS[check.check] ?? check.check}</th>
                    <td>{check.passed ? <Pill tone="ok">Passed</Pill> : <Pill tone="bad">Blocked</Pill>}</td>
                    <td>{!check.passed && check.reason_code !== null ? reasonText(check.reason_code) : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {data.approval !== null && (
        <p className={styles.note}>
          Approval: {data.approval.status}
          {data.approval.decided_at !== null && (
            <>
              {" "}
              (<LocalTime iso={data.approval.decided_at} />)
            </>
          )}
        </p>
      )}
    </article>
  );
}

/** The step's outcome as a tag: done or recorded in green, refused in red, anything else neutral. */
const OUTCOME_TONE: Record<string, "ok" | "bad"> = { recorded: "ok", executed: "ok", blocked: "bad", failed: "bad", rejected: "bad" };

/**
 * The flight recorder's replay (design 19-flight-recorder-run, GRD-03, FRONTEND_UI 3.19): the steps in order on the left, one
 * selected in `?step=`, with first, previous, next and last, and the selected step in full on the right. It replays one
 * campaign (`campaignId`) or one run (`runId`). A blocked row carries a Blocked tag and the reason in words.
 * ponytail: no duration bars. A row carries one moment (`created_at`); an action's `executed_at` includes the hours it waited
 * for the person, so there is no real start and end per step to draw to scale.
 */
export function RecorderView(props: { campaignId: string } | { runId: string }) {
  const campaignId = "campaignId" in props ? props.campaignId : undefined;
  const runId = "runId" in props ? props.runId : undefined;
  const api = useApi();
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  // Hooks cannot be called conditionally, so both queries are built and only the one asked for is enabled
  const byCampaign = useQuery({ ...recorderQuery(api, campaignId ?? ""), enabled: campaignId !== undefined });
  const byRun = useQuery({ ...recorderRunQuery(api, runId ?? ""), enabled: runId !== undefined });
  const rows = campaignId !== undefined ? byCampaign : byRun;
  const scope = campaignId !== undefined ? `campaign_id=${campaignId}` : `run_id=${runId}`;
  const list = rows.data ?? [];
  const roles = [...new Set(list.map((row) => row.agent_role))];
  const runName = roles.length === 1 ? `${AGENT_ROLE_LABELS[roles[0]] ?? roles[0]} run` : "Run";

  const back =
    campaignId !== undefined ? (
      <LinkButton href={`/app/campaigns/${campaignId}?tab=timeline`} size="sm">
        <BackGlyph />
        Back to the campaign
      </LinkButton>
    ) : (
      <LinkButton href="/control/runs" size="sm">
        <BackGlyph />
        Back to agent runs
      </LinkButton>
    );
  // A run is titled by what it ended with: its last step. A campaign's replay is the recorder itself.
  const title = campaignId === undefined && list.length > 0 ? recordedSummary(list[list.length - 1]) : "Flight recorder";
  const header = (
    <>
      <div className={styles.toprow}>
        <nav className={styles.crumb} aria-label="Breadcrumb">
          <ol>
            <li>
              <Link href="/control/recorder">Flight recorder</Link>
            </li>
            <li aria-current="page">{campaignId !== undefined ? "Campaign replay" : runName}</li>
          </ol>
        </nav>
        {back}
      </div>
      <header className={styles.head}>
        <p className="t-eyebrow muted">Flight recorder · Replay</p>
        <h1 className="t-page">{title}</h1>
      </header>
    </>
  );
  if (rows.isPending)
    return (
      <>
        {header}
        <p role="status" className="sr-only">
          Loading the flight recorder...
        </p>
        <div className={`${kit.panel} ${styles.skel}`} aria-hidden="true" />
      </>
    );
  if (rows.isError)
    return (
      <>
        {header}
        <ErrorState what="Could not load the flight recorder." error={rows.error} onRetry={() => void rows.refetch()} />
      </>
    );
  if (list.length === 0)
    return (
      <>
        {header}
        <EmptyState>Nothing was recorded for this {campaignId !== undefined ? "campaign" : "run"} yet.</EmptyState>
      </>
    );

  const asked = Number(params.get("step"));
  const index = Math.max(0, list.findIndex((row) => row.id === asked));
  const selected = list[index];
  const blocked = list.filter((row) => row.status === "blocked").length;
  const outside = list.filter((row) => row.kind === "outside_action").length;
  const cost = list.reduce((sum, row) => sum + Number(row.cost_usd), 0);

  function go(next: number) {
    const target = list[Math.min(list.length - 1, Math.max(0, next))];
    const query = new URLSearchParams(params.toString());
    query.set("step", String(target.id));
    router.replace(`${path}?${query.toString()}`, { scroll: false });
  }

  return (
    <>
      {header}
      <StatTiles label="This replay in numbers">
        <StatTile label="Steps" value={list.length} />
        <StatTile label="Outside actions" value={outside} />
        <StatTile label="Blocked" value={<span className={blocked === 0 ? styles.zero : undefined}>{blocked}</span>} />
        <StatTile label="Model cost" value={<span className={styles.money}>{usd(String(cost))}</span>} />
      </StatTiles>
      <div className={styles.row2}>
        <section className={`${kit.panel} rise ${styles.stepsPanel}`} style={{ ["--rise-delay" as string]: "60ms" }} aria-labelledby="steps-title">
          <h2 className={kit.panelTitle}>
            <span id="steps-title">Steps</span>
            <small className={kit.panelSub}>In the order the agent proposed them</small>
          </h2>
          <nav aria-label="Steps" className={styles.stepsScroll}>
            <ol className={styles.timeline}>
              {list.map((row, n) => {
                const reason = blockedReasonCode(row);
                const tone = row.status === "blocked" || row.status === "failed" ? "bad" : n <= index ? "ok" : undefined;
                return (
                  <li key={row.id} className={styles.tl} data-tone={tone}>
                    <Link
                      className={styles.stepcard}
                      href={`${path}?${scope}&step=${row.id}`}
                      aria-current={n === index ? "step" : undefined}
                      scroll={false}
                    >
                      <span className={styles.stepHead}>
                        <b>
                          {n + 1}. {AGENT_ROLE_LABELS[row.agent_role] ?? row.agent_role}
                        </b>
                        <span className={styles.k2}>{KIND_LABELS[row.kind]}</span>
                        {row.status === "blocked" && <Tag tone="bad">Blocked</Tag>}
                      </span>
                      <small>{recordedSummary(row)}</small>
                      {reason !== null && <small>{reasonText(reason)}</small>}
                    </Link>
                  </li>
                );
              })}
            </ol>
          </nav>
        </section>
        <section className={`${kit.panel} rise ${styles.detailPanel}`} style={{ ["--rise-delay" as string]: "120ms" }} aria-label="Step detail">
          <div className={styles.nav} role="group" aria-label="Step through the run">
            <Button size="sm" isDisabled={index === 0} onPress={() => go(0)}>
              First
            </Button>
            <Button size="sm" isDisabled={index === 0} onPress={() => go(index - 1)} aria-label="Previous step">
              <ChevronGlyph flip />
              Previous
            </Button>
            <span className={styles.pos} aria-live="polite">
              Step {index + 1} of {list.length}
            </span>
            <Button size="sm" isDisabled={index === list.length - 1} onPress={() => go(index + 1)} aria-label="Next step">
              Next
              <ChevronGlyph />
            </Button>
            <Button size="sm" isDisabled={index === list.length - 1} onPress={() => go(list.length - 1)}>
              Last
            </Button>
          </div>
          <Entry id={selected.id} />
        </section>
      </div>
    </>
  );
}

function BackGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H5M11 18l-6-6 6-6" />
    </svg>
  );
}

function ChevronGlyph({ flip = false }: { flip?: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={flip ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
    </svg>
  );
}
