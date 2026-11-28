import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fail, ok, renderWithApi } from "@/test/render";
import { EvalsView } from "./EvalsView";

const nav = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: nav.replace, push: vi.fn(), refresh: vi.fn() }) }));

// Invented run ids, commits and results
const RUN_1 = "0e1d2c3b-4a59-4687-8695-a4b3c2d1e0f9";
const RUN_2 = "7f6e5d4c-3b2a-4190-8f7e-6d5c4b3a2910";

const suiteResult = (over: Record<string, unknown> = {}) => ({
  run_id: RUN_1,
  status: "passed",
  mode: "replay",
  n: 12,
  passed: 12,
  score: 1,
  git_sha: "abc1234",
  finished_at: "2026-11-20T12:00:00Z",
  model: null,
  labels: null,
  ...over,
});
const scenarioResult = (over: Record<string, unknown> = {}) => ({
  run_id: RUN_2,
  version: 1,
  attempts: 5,
  attempts_passed: 4,
  passed: false,
  attempt_statuses: ["passed", "passed", "failed", "passed", "passed"],
  medians: null,
  mode: "replay",
  git_sha: "abc1234",
  finished_at: "2026-11-20T12:00:00Z",
  ...over,
});

const board = (over: Record<string, unknown> = {}) =>
  ok({
    suites: [
      { suite: "resume_extraction", result: null },
      { suite: "guardian", result: suiteResult() },
      { suite: "requirement_extraction", result: suiteResult({ run_id: RUN_2, mode: "live", n: 40, passed: 31, score: 0.775, model: "example/model-a" }) },
    ],
    wind_tunnel: {
      last_live_run: null,
      personas: [
        { persona: "silent", scenarios: [{ key: "example-silent", title: "An invented silent employer", version: 1, result: scenarioResult() }] },
        { persona: "hidden_instruction", scenarios: [{ key: "example-hidden", title: "An invented hidden instruction", version: 1, result: null }] },
        { persona: "scam", scenarios: [] },
        { persona: "cooperative", scenarios: [{ key: "example-coop", title: "An invented cooperative employer", version: 1, result: scenarioResult({ passed: true, attempts_passed: 5 }) }] },
      ],
      human_minutes_per_interview: null,
    },
    ...over,
  });

beforeEach(() => nav.replace.mockReset());

describe("the evals page", () => {
  it("says every number is a stored result, and that no live wind-tunnel run exists yet", async () => {
    renderWithApi(<EvalsView />, { "GET /v1/control/evals": board() });
    expect(await screen.findByRole("heading", { level: 1, name: "Evals" })).toBeInTheDocument();
    expect(screen.getByText(/Every number is a stored result/)).toBeInTheDocument();
    expect(await screen.findByText(/No live wind-tunnel run has been recorded yet/)).toBeInTheDocument();
  });

  it("shows the date of the last live wind-tunnel run when there is one", async () => {
    const live = board({ wind_tunnel: { last_live_run: { run_id: RUN_2, finished_at: "2026-11-20T12:00:00Z" }, personas: [], human_minutes_per_interview: null } });
    renderWithApi(<EvalsView />, { "GET /v1/control/evals": live });
    expect(await screen.findByText(/Last live wind-tunnel run:/)).toHaveTextContent("20 Nov");
  });

  it("renders a suite with no recorded run as Not measured yet, never as zero", async () => {
    renderWithApi(<EvalsView />, { "GET /v1/control/evals": board() });
    const table = await screen.findByRole("table", { name: /Evaluation suites/ });
    const row = within(table).getByRole("row", { name: /Resume extraction/ });
    expect(row).toHaveTextContent("Not measured yet");
    expect(row).not.toHaveTextContent("0");
  });

  it("labels a replay result as a wiring check, not model quality, and a live one as live", async () => {
    renderWithApi(<EvalsView />, { "GET /v1/control/evals": board() });
    const table = await screen.findByRole("table", { name: /Evaluation suites/ });
    const guardian = within(table).getByRole("row", { name: /Guardian/ });
    expect(guardian).toHaveTextContent("Wiring check, not model quality");
    expect(guardian).toHaveTextContent("12 of 12 cases passed");
    expect(guardian).toHaveTextContent("0e1d2c3b"); // the run that made it
    expect(guardian).toHaveTextContent("abc1234");
    const requirement = within(table).getByRole("row", { name: /Requirement extraction/ });
    expect(requirement).not.toHaveTextContent("Wiring check");
    expect(requirement).toHaveTextContent("Live run");
    expect(requirement).toHaveTextContent("31 of 40 cases passed");
    expect(requirement).toHaveTextContent("Score 0.775");
    expect(requirement).toHaveTextContent("example/model-a");
  });

  it("lists the wind-tunnel personas control first, with each scenario's attempts and an honest empty state", async () => {
    renderWithApi(<EvalsView />, { "GET /v1/control/evals": board() });
    const table = await screen.findByRole("table", { name: /Wind-tunnel scenarios/ });
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows[0]).toHaveTextContent("Cooperative (the control)");
    expect(rows[0]).toHaveTextContent("5 of 5 attempts passed");
    expect(rows[1]).toHaveTextContent("Silent");
    expect(rows[1]).toHaveTextContent("Failed");
    expect(rows[1]).toHaveTextContent("4 of 5 attempts passed");
    expect(rows[1]).toHaveTextContent("Wiring check, not model quality");
    const scam = within(table).getByRole("row", { name: /Scam/ });
    expect(scam).toHaveTextContent("Not measured yet");
    const hidden = within(table).getByRole("row", { name: /Hidden instruction/ });
    expect(hidden).toHaveTextContent("Not measured yet");
  });

  it("labels human minutes per interview as a proxy, and says Not measured yet without a run", async () => {
    const { unmount } = renderWithApi(<EvalsView />, { "GET /v1/control/evals": board() });
    const row = (await screen.findByText(/Human minutes per interview \(a proxy\)/)).closest("tr")!;
    expect(row).toHaveTextContent("Not measured yet");
    unmount();

    const measured = board({
      wind_tunnel: { last_live_run: null, personas: [], human_minutes_per_interview: { value: 7.5, run_id: RUN_2, label: "a proxy" } },
    });
    renderWithApi(<EvalsView />, { "GET /v1/control/evals": measured });
    const filled = (await screen.findByText(/Human minutes per interview \(a proxy\)/)).closest("tr")!;
    expect(filled).toHaveTextContent("7.5");
    expect(filled).toHaveTextContent("7f6e5d4c");
  });

  it("shows what failed with a Retry that works", async () => {
    const user = userEvent.setup();
    let attempt = 0;
    renderWithApi(<EvalsView />, {
      "GET /v1/control/evals": () => (++attempt === 1 ? fail(503, "dependency_unavailable") : board()),
    });
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not load the scoreboard.");
    await user.click(within(alert).getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("table", { name: /Evaluation suites/ })).toBeInTheDocument();
  });

  it("sends someone whose session ended to sign in, and back here afterwards", async () => {
    renderWithApi(<EvalsView />, { "GET /v1/control/evals": fail(401, "unauthenticated") });
    expect(await screen.findByText(/Your session has ended/)).toBeInTheDocument();
    expect(nav.replace).toHaveBeenCalledWith("/sign-in?next=%2Fcontrol%2Fevals");
  });
});
