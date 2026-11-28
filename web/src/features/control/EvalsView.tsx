"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import ledger from "@/components/ui/ledger.module.css";
import { Pill } from "@/components/ui/Pill";
import { ErrorState } from "@/components/ui/States";
import { TitleBlock } from "@/components/ui/TitleBlock";
import { LocalTime } from "@/components/ui/Viewer";
import { useApi } from "@/lib/api/context";
import { isFailure } from "@/lib/api/errors";
import type { Scoreboard } from "@/lib/api/types";
import { evalsQuery } from "./queries";
import styles from "./evals.module.css";

const SIGN_IN = `/sign-in?next=${encodeURIComponent("/control/evals")}`;
const NOT_MEASURED = "Not measured yet";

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
  cooperative: "Cooperative (the control)",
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

/** The page "Evals" (FRONTEND_UI 3.20): stored results only. A value with no recorded run says so; it is never shown as zero. */
export function EvalsView() {
  const api = useApi();
  const router = useRouter();
  const board = useQuery(evalsQuery(api));

  const sessionEnded = isFailure(board.error, "unauthenticated");
  useEffect(() => {
    if (sessionEnded) router.replace(SIGN_IN);
  }, [sessionEnded, router]);

  const live = board.data?.wind_tunnel.last_live_run ?? null;
  return (
    <>
      <TitleBlock
        title="Evals"
        lines={
          <>
            <p>Every number is a stored result and names the run that recorded it.</p>
            {board.data && (
              <p>
                {live ? (
                  <>
                    Last live wind-tunnel run: <LocalTime iso={live.finished_at} /> (pull requests use recorded replays).
                  </>
                ) : (
                  "No live wind-tunnel run has been recorded yet. Pull requests use recorded replays, which check the wiring only."
                )}
              </p>
            )}
          </>
        }
      />
      {sessionEnded ? (
        <p role="status">Your session has ended. Taking you to sign in.</p>
      ) : board.isError ? (
        <ErrorState what="Could not load the scoreboard." error={board.error} onRetry={() => void board.refetch()} />
      ) : !board.data ? (
        <p role="status" className="muted">
          Loading the scoreboard.
        </p>
      ) : (
        <>
          <SuitesTable suites={board.data.suites} />
          <WindTunnel tunnel={board.data.wind_tunnel} />
        </>
      )}
    </>
  );
}

function SuitesTable({ suites }: { suites: Suite[] }) {
  return (
    <section className={styles.section} aria-labelledby="suites-heading">
      <h2 id="suites-heading" className="t-section">
        Gold sets
      </h2>
      <table className={ledger.table}>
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
              <th scope="row">{SUITE_LABELS[suite.suite] ?? humanize(suite.suite)}</th>
              {suite.result === null ? (
                <td colSpan={5} data-label="Result" className="muted">
                  {NOT_MEASURED}
                </td>
              ) : (
                <SuiteCells result={suite.result} />
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function SuiteCells({ result }: { result: SuiteResult }) {
  const counted = result.n !== null && result.passed !== null;
  return (
    <>
      <td data-label="Result">
        <Verdict passed={result.status === "passed"} />
        {counted && (
          <span className={styles.sub}>
            {result.passed} of {result.n} cases passed
          </span>
        )}
        {result.score !== null && <span className={`${styles.sub} ${styles.figure}`}>Score {result.score.toFixed(3)}</span>}
        <span className={styles.sub}>
          <ModeLabel mode={result.mode} />
        </span>
      </td>
      <td data-label="Run">
        <RunId id={result.run_id} />
      </td>
      <td data-label="Date">
        <LocalTime iso={result.finished_at} />
      </td>
      <td className={styles.sha} data-label="Commit">
        <span className={styles.figure}>{result.git_sha}</span>
      </td>
      <td data-label="Model">{result.model ?? <span className="muted">Not applicable</span>}</td>
    </>
  );
}

function WindTunnel({ tunnel }: { tunnel: Scoreboard["wind_tunnel"] }) {
  const rank = (persona: Persona) => {
    const at = PERSONA_ORDER.indexOf(persona.persona);
    return at === -1 ? PERSONA_ORDER.length : at;
  };
  const personas = [...tunnel.personas].sort((a, b) => rank(a) - rank(b));
  const minutes = tunnel.human_minutes_per_interview;
  return (
    <section className={styles.section} aria-labelledby="tunnel-heading">
      <h2 id="tunnel-heading" className="t-section">
        Wind tunnel
      </h2>
      <p className={styles.note}>
        Each scenario is played against a simulated employer several times, and every attempt must pass. The cooperative employer is the control.
      </p>
      <table className={ledger.table}>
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
            <th scope="row" colSpan={2}>
              Human minutes per interview ({minutes?.label ?? "a proxy"})
            </th>
            {minutes === null ? (
              <td colSpan={4} data-label="Result" className="muted">
                {NOT_MEASURED}
              </td>
            ) : (
              <>
                <td data-label="Result">
                  <span className={styles.figure}>{minutes.value}</span>
                </td>
                <td colSpan={3} data-label="Run">
                  <RunId id={minutes.run_id} />
                </td>
              </>
            )}
          </tr>
        </tbody>
      </table>
    </section>
  );
}

function personaRows(persona: Persona): ReactNode[] {
  const name = PERSONA_LABELS[persona.persona] ?? humanize(persona.persona);
  if (persona.scenarios.length === 0)
    return [
      <tr key={persona.persona}>
        <th scope="row">{name}</th>
        <td colSpan={5} data-label="Scenario" className="muted">
          {NOT_MEASURED}: no scenario is defined for this persona.
        </td>
      </tr>,
    ];
  return persona.scenarios.map((scenario, index) => {
    const result = scenario.result;
    return (
      <tr key={scenario.key}>
        <th scope="row">{index === 0 ? name : <span className="sr-only">{name}</span>}</th>
        <td data-label="Scenario">{scenario.title}</td>
        {result === null ? (
          <td colSpan={4} data-label="Result" className="muted">
            {NOT_MEASURED}
          </td>
        ) : (
          <>
            <td data-label="Result">
              <Verdict passed={result.passed} />
              <span className={styles.sub}>
                {result.attempts_passed} of {result.attempts} attempts passed
              </span>
              <span className={styles.sub}>
                <ModeLabel mode={result.mode} />
              </span>
            </td>
            <td data-label="Run">
              <RunId id={result.run_id} />
            </td>
            <td data-label="Date">
              <LocalTime iso={result.finished_at} />
            </td>
            <td className={styles.sha} data-label="Commit">
              <span className={styles.figure}>{result.git_sha}</span>
            </td>
          </>
        )}
      </tr>
    );
  });
}
