"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import { DataTable } from "@/components/ui/DataTable";
import { Panel } from "@/components/ui/Panel";
import { Pill } from "@/components/ui/Pill";
import { ErrorState } from "@/components/ui/States";
import { TitleBlock } from "@/components/ui/TitleBlock";
import { LocalTime } from "@/components/ui/Viewer";
import { useApi } from "@/lib/api/context";
import { isFailure } from "@/lib/api/errors";
import type { Scoreboard } from "@/lib/api/types";
import { useViewer } from "@/lib/viewer";
import styles from "./evals.module.css";
import { CoverageRing, HistoryChart, historyPoints } from "./EvalsViewCharts";
import ftabs from "./ftabs.module.css";
import { evalsQuery, suiteHistoryQuery } from "./queries";
import { useUrlChoice } from "./urlChoice";

const SIGN_IN = `/sign-in?next=${encodeURIComponent("/control/evals")}`;
const NOT_MEASURED = "Not measured yet";
const TABS = ["gold", "wind"] as const;

type Suite = Scoreboard["suites"][number];
type SuiteResult = NonNullable<Suite["result"]>;
type Persona = Scoreboard["wind_tunnel"]["personas"][number];

const SUITE_LABELS: Record<string, string> = {
  resume_extraction: "Resume extraction",
  requirement_extraction: "Requirement extraction",
  evidence_faithfulness: "Evidence faithfulness",
  tailoring_integrity: "Tailoring integrity",
  matching_benchmark: "Matching benchmark",
  injection: "Prompt injection",
  constraint_property: "Constraint checks",
  record_proposals: "Record proposals",
  chat: "Chat",
  dossier: "Company dossier",
  twin: "Twin",
  guardian: "Guardian",
  agent_drafts: "Agent drafts",
  location_accuracy: "Location accuracy",
  role_intake: "Role intake",
};

const PERSONA_LABELS: Record<string, string> = {
  cooperative: "Cooperative",
  silent: "Silent",
  lowball: "Lowball",
  scam: "Scam",
  hidden_instruction: "Hidden instruction",
};
const PERSONA_ORDER = ["cooperative", "silent", "lowball", "scam", "hidden_instruction"];

const humanize = (key: string) => {
  const words = key.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};
const suiteName = (suite: string) => SUITE_LABELS[suite] ?? humanize(suite);

/** A replay run replays recordings and calls no model: it shows the wiring works, and says nothing about quality. */
function ModeLabel({ mode }: { mode: string }) {
  if (mode === "replay") return <Pill tone="warn">Wiring check, not model quality</Pill>;
  if (mode === "live") return <Pill tone="stage">Live run</Pill>;
  return <Pill tone="stage">{humanize(mode)}</Pill>;
}

/** The run that made a number, by the start of its id; the whole id is on hover and for screen readers. */
function RunId({ id }: { id: string }) {
  return (
    <span className={styles.figure} title={id}>
      {id.slice(0, 8)}
      <span className="sr-only"> ({id})</span>
    </span>
  );
}

function Verdict({ passed }: { passed: boolean }) {
  return passed ? <Pill tone="ok">Passed</Pill> : <Pill tone="bad">Failed</Pill>;
}

function NotMeasured() {
  return (
    <span className={styles.empty}>
      <i aria-hidden="true" />
      {NOT_MEASURED}
    </span>
  );
}

/** An empty cell: a dash for the eye, "None" for a screen reader. */
function Dash({ count = 1 }: { count?: number }) {
  return Array.from({ length: count }, (_, index) => (
    <td key={index} className={styles.dash}>
      <span aria-hidden="true">—</span>
      <span className="sr-only">None</span>
    </td>
  ));
}

const sortPersonas = (personas: Persona[]) => {
  const rank = (persona: Persona) => {
    const at = PERSONA_ORDER.indexOf(persona.persona);
    return at === -1 ? PERSONA_ORDER.length : at;
  };
  return [...personas].sort((a, b) => rank(a) - rank(b));
};

/** The rows of the wind-tunnel table: one per scenario, one for a persona with none, and the human-minutes proxy. */
const windRows = (tunnel: Scoreboard["wind_tunnel"]) =>
  tunnel.personas.reduce((sum, persona) => sum + Math.max(persona.scenarios.length, 1), 0) + 1;

/**
 * The page "Evals" (design 24-evals; FRONTEND_UI 3.20): stored results only, in two tabs, Gold sets and Wind tunnel
 * (`?tab=wind`). A value with no recorded run says "Not measured yet"; it is never shown as zero, and no chart is drawn
 * until a suite has a stored result. A measured suite's results over time come from its history.
 */
export function EvalsView() {
  const api = useApi();
  const router = useRouter();
  const board = useQuery(evalsQuery(api));
  const [tab, setTab] = useUrlChoice("tab", TABS, "gold");

  const sessionEnded = isFailure(board.error, "unauthenticated");
  useEffect(() => {
    if (sessionEnded) router.replace(SIGN_IN);
  }, [sessionEnded, router]);

  const live = board.data?.wind_tunnel.last_live_run ?? null;
  const counts = board.data ? { gold: board.data.suites.length, wind: windRows(board.data.wind_tunnel) } : null;
  return (
    <div className={styles.page}>
      <TitleBlock eyebrow="Control · Evals" title="Evals" lines={<p>Every number is a stored result and names the run that recorded it.</p>} />
      {board.data && (
        <div className={styles.notice} role="note">
          <svg className={styles.noticeIcon} viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="8.5" />
            <path d="M12 11v5M12 8h.01" />
          </svg>
          {live ? (
            <span>
              <b>
                Last live wind-tunnel run: <LocalTime iso={live.finished_at} />.
              </b>{" "}
              Pull requests use recorded replays, which check the wiring only.
            </span>
          ) : (
            <span>
              <b>No live wind-tunnel run has been recorded yet.</b> Pull requests use recorded replays, which check the wiring only.
            </span>
          )}
        </div>
      )}
      {sessionEnded ? (
        <p role="status">Your session has ended. Taking you to sign in.</p>
      ) : board.isError ? (
        <ErrorState what="Could not load the scoreboard." error={board.error} onRetry={() => void board.refetch()} />
      ) : !board.data || !counts ? (
        <div className={styles.split} aria-busy="true">
          <p role="status" className="sr-only">
            Loading the scoreboard.
          </p>
          <div className={styles.skeleton} />
          <div className={styles.skeleton} style={{ minHeight: 420 }} />
        </div>
      ) : (
        <>
          <div className={`${ftabs.tabs} ${ftabs.big}`} role="tablist" aria-label="Eval sections">
            {TABS.map((one) => (
              <button
                key={one}
                id={`evals-tab-${one}`}
                type="button"
                role="tab"
                className={ftabs.tab}
                aria-selected={tab === one}
                aria-controls={`evals-panel-${one}`}
                tabIndex={tab === one ? 0 : -1}
                onClick={() => setTab(one)}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
                  const next = TABS[(TABS.indexOf(one) + 1) % TABS.length];
                  setTab(next);
                  document.getElementById(`evals-tab-${next}`)?.focus();
                }}
              >
                {one === "gold" ? "Gold sets" : "Wind tunnel"}
                <em>{counts[one]}</em>
              </button>
            ))}
          </div>
          <div id={`evals-panel-${tab}`} role="tabpanel" aria-labelledby={`evals-tab-${tab}`} className={styles.split}>
            {tab === "gold" ? <GoldSets suites={board.data.suites} /> : <WindTunnel tunnel={board.data.wind_tunnel} />}
          </div>
        </>
      )}
    </div>
  );
}

function GoldSets({ suites }: { suites: Suite[] }) {
  const measured = suites.filter((suite) => suite.result !== null);
  const names = measured.map((suite) => suite.suite);
  const [picked, pick] = useUrlChoice("suite", names, names[0] ?? "");
  const total = suites.length;
  return (
    <>
      <Panel title="Gold sets" sub="Suites with a stored result" delay={60}>
        <div className={styles.cov}>
          <CoverageRing filled={measured.length} total={total} label={`${measured.length} of ${total} gold set suites measured`} />
          <p className={styles.txt}>
            {measured.length === 0 ? (
              <>
                <b>{NOT_MEASURED}</b>None of the {total} suites has a stored result, so there are no scores to chart.
              </>
            ) : (
              <>
                <b>
                  {measured.length} of {total} measured
                </b>
                {measured.length === total ? "Every suite has a stored result." : `${total - measured.length} still ${total - measured.length === 1 ? "has" : "have"} no stored result.`}
              </>
            )}
          </p>
          <dl className={styles.facts}>
            <div>
              <dt>Suites</dt>
              <dd>{total}</dd>
            </div>
            <div>
              <dt>With a stored result</dt>
              <dd>{measured.length}</dd>
            </div>
          </dl>
          {picked !== "" && <SuiteHistory suite={picked} />}
        </div>
      </Panel>
      <Panel title={`All ${total} suites`} sub={`Each result names its run, date, commit and model${total > 8 ? " · scroll for more" : ""}`} delay={120}>
        <DataTable label="Gold set suites table, scrolls" maxHeight={428}>
          <caption className="sr-only">Evaluation suites and the latest recorded result of each</caption>
          <thead>
            <tr>
              <th scope="col">Suite</th>
              <th scope="col">Result</th>
              <th scope="col">Run</th>
              <th scope="col">Date</th>
              <th scope="col">Commit</th>
              <th scope="col">Model</th>
            </tr>
          </thead>
          <tbody>
            {suites.map((suite) => (
              <tr key={suite.suite}>
                <th scope="row" className={styles.nm}>
                  {suiteName(suite.suite)}
                  {suite.result !== null && (
                    <button
                      type="button"
                      className={styles.histBtn}
                      aria-pressed={picked === suite.suite}
                      aria-label={`Show ${suiteName(suite.suite)} over time`}
                      onClick={() => pick(suite.suite)}
                    >
                      History
                    </button>
                  )}
                </th>
                {suite.result === null ? (
                  <>
                    <td>
                      <NotMeasured />
                    </td>
                    <Dash count={4} />
                  </>
                ) : (
                  <SuiteCells result={suite.result} />
                )}
              </tr>
            ))}
          </tbody>
        </DataTable>
      </Panel>
    </>
  );
}

/** One measured suite over time, from its history: newest page, oldest on the left. Fetched when it is first shown. */
function SuiteHistory({ suite }: { suite: string }) {
  const api = useApi();
  const { locale, timeZone } = useViewer();
  const history = useQuery(suiteHistoryQuery(api, suite));
  const day = (iso: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone }).format(new Date(iso));
  const results = history.data?.results ?? [];
  const points = historyPoints(results, day);
  const replays = points.filter((point) => point.replay).length;
  const unscored = results.length - points.length;
  let body: ReactNode;
  if (history.isError) body = <ErrorState what="Could not load this suite's history." error={history.error} onRetry={() => void history.refetch()} />;
  else if (!history.data) body = <div className={styles.skeleton} style={{ minHeight: 96 }} aria-hidden="true" />;
  else if (points.length === 0) body = <p className={styles.why}>No run of this suite recorded a score or a case count, so there is nothing to chart.</p>;
  else
    body = (
      <>
        <HistoryChart points={points} suite={suiteName(suite)} />
        <p className={styles.why}>
          {points.length} {points.length === 1 ? "run" : "runs"}, oldest on the left: the stored score, or the share of cases passed.
          {replays > 0 && ` ${replays === points.length ? "All are" : `${replays} ${replays === 1 ? "is a" : "are"}`} replay${replays === 1 && replays !== points.length ? "" : "s"} (grey), which check the wiring, not model quality.`}
          {unscored > 0 && ` ${unscored} without a score or count ${unscored === 1 ? "is" : "are"} left out.`}
        </p>
      </>
    );
  return (
    <section className={styles.history} aria-labelledby="suite-history-heading">
      <h3 id="suite-history-heading" className={styles.historyTitle}>
        {suiteName(suite)} over time
      </h3>
      {body}
    </section>
  );
}

function SuiteCells({ result }: { result: SuiteResult }) {
  const counted = result.n !== null && result.passed !== null;
  return (
    <>
      <td>
        <span className={styles.result}>
          <Verdict passed={result.status === "passed"} />
          <ModeLabel mode={result.mode} />
        </span>
        {counted && (
          <span className={styles.sub}>
            {result.passed} of {result.n} cases passed
          </span>
        )}
        {result.score !== null && <span className={`${styles.sub} ${styles.figure}`}>Score {result.score.toFixed(3)}</span>}
      </td>
      <td>
        <RunId id={result.run_id} />
      </td>
      <td className={styles.when}>
        <LocalTime iso={result.finished_at} />
      </td>
      <td className={styles.sha}>
        <span className={styles.figure}>{result.git_sha}</span>
      </td>
      <td>{result.model ?? <span className="muted">Not applicable</span>}</td>
    </>
  );
}

function WindTunnel({ tunnel }: { tunnel: Scoreboard["wind_tunnel"] }) {
  const personas = sortPersonas(tunnel.personas);
  const withScenario = personas.filter((persona) => persona.scenarios.length > 0).length;
  const minutes = tunnel.human_minutes_per_interview;
  const proxy = `Human minutes per interview (${minutes?.label ?? "a proxy"})`;
  return (
    <>
      <Panel title="Wind tunnel" sub="Personas with a defined scenario" delay={60}>
        <div className={styles.cov}>
          <CoverageRing filled={withScenario} total={personas.length} label={`${withScenario} of ${personas.length} personas have a scenario`} />
          <p className={styles.txt}>
            <b>{withScenario === 0 ? "No scenario defined" : `${withScenario} of ${personas.length} personas have a scenario`}</b>
            {minutes === null ? `${proxy} is not measured yet${withScenario === 0 ? " either" : ""}.` : `${proxy}: ${minutes.value}.`}
          </p>
        </div>
      </Panel>
      <Panel
        title="Personas"
        sub="Each scenario is played against a simulated employer several times, and every attempt must pass. The cooperative employer is the control."
        delay={120}
      >
        <DataTable label="Wind tunnel table, scrolls" maxHeight={428}>
          <caption className="sr-only">Wind-tunnel scenarios by employer persona and the latest recorded result of each</caption>
          <thead>
            <tr>
              <th scope="col">Persona</th>
              <th scope="col">Scenario</th>
              <th scope="col">Result</th>
              <th scope="col">Run</th>
              <th scope="col">Date</th>
              <th scope="col">Commit</th>
            </tr>
          </thead>
          <tbody>
            {personas.flatMap((persona) => personaRows(persona))}
            <tr>
              <th scope="row" className={styles.nm}>
                {proxy}
              </th>
              {minutes === null ? (
                <>
                  <Dash />
                  <td>
                    <NotMeasured />
                  </td>
                  <Dash count={3} />
                </>
              ) : (
                <>
                  <Dash />
                  <td>
                    <span className={styles.figure}>{minutes.value}</span>
                  </td>
                  <td>
                    <RunId id={minutes.run_id} />
                  </td>
                  <Dash count={2} />
                </>
              )}
            </tr>
          </tbody>
        </DataTable>
      </Panel>
    </>
  );
}

function PersonaName({ persona }: { persona: string }) {
  return (
    <>
      {PERSONA_LABELS[persona] ?? humanize(persona)}
      {persona === "cooperative" && <span className={styles.ctl}>the control</span>}
    </>
  );
}

function personaRows(persona: Persona): ReactNode[] {
  if (persona.scenarios.length === 0)
    return [
      <tr key={persona.persona}>
        <th scope="row" className={styles.nm}>
          <PersonaName persona={persona.persona} />
        </th>
        <td className={styles.why}>No scenario is defined for this persona.</td>
        <td>
          <NotMeasured />
        </td>
        <Dash count={3} />
      </tr>,
    ];
  return persona.scenarios.map((scenario, index) => {
    const result = scenario.result;
    return (
      <tr key={scenario.key}>
        <th scope="row" className={styles.nm}>
          {index === 0 ? (
            <PersonaName persona={persona.persona} />
          ) : (
            <span className="sr-only">
              <PersonaName persona={persona.persona} />
            </span>
          )}
        </th>
        <td>{scenario.title}</td>
        {result === null ? (
          <>
            <td>
              <NotMeasured />
            </td>
            <Dash count={3} />
          </>
        ) : (
          <>
            <td>
              <span className={styles.result}>
                <Verdict passed={result.passed} />
                <ModeLabel mode={result.mode} />
              </span>
              <span className={styles.sub}>
                {result.attempts_passed} of {result.attempts} attempts passed
              </span>
            </td>
            <td>
              <RunId id={result.run_id} />
            </td>
            <td className={styles.when}>
              <LocalTime iso={result.finished_at} />
            </td>
            <td className={styles.sha}>
              <span className={styles.figure}>{result.git_sha}</span>
            </td>
          </>
        )}
      </tr>
    );
  });
}
