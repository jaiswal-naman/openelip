import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fail, ok, renderWithApi } from "@/test/render";
import { RunsList, RunsView } from "./RunsView";

const nav = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: nav.replace, push: vi.fn(), refresh: vi.fn() }) }));

// Invented ids, companies and figures
const CAMPAIGN = "5c9d1e3f-4a6b-4c8d-8e2f-a3b4c5d6e780";
const RUN_A = "11111111-2222-4333-8444-555555555551";
const RUN_B = "11111111-2222-4333-8444-555555555552";
const RUN_C = "11111111-2222-4333-8444-555555555553";
const RUN_D = "11111111-2222-4333-8444-555555555554";

const run = (over: Record<string, unknown>) => ({
  id: RUN_A,
  source: "campaign",
  campaign: { id: CAMPAIGN, title: "Staff Engineer", company_name: "Acme Example Co" },
  agent_role: "writer",
  status: "succeeded",
  blocked: 0,
  cost_usd: "0.090000",
  trigger: null,
  started_at: "2026-11-22T09:14:02Z",
  finished_at: "2026-11-22T09:14:43Z",
  duration_ms: 41000,
  ...over,
});
const runs = (list: unknown[], next_cursor: string | null = null) => ok({ runs: list, server_time: "2026-11-22T10:00:00Z", next_cursor });

const LIST = [
  run({ id: RUN_A, status: "running", finished_at: null, duration_ms: null, cost_usd: "0.010000" }),
  run({ id: RUN_B, agent_role: "chaser", blocked: 2, cost_usd: "0.003000", duration_ms: 3000 }),
  run({ id: RUN_C, agent_role: "researcher", status: "failed", duration_ms: 245000 }),
  run({ id: RUN_D, source: "matching", campaign: null, agent_role: "scout", cost_usd: null, trigger: "nightly", duration_ms: 240000 }),
];

beforeEach(() => nav.replace.mockReset());

describe("the agent runs page", () => {
  it("titles itself and counts what the person can act on", async () => {
    renderWithApi(<RunsView />, { "GET /v1/control/runs": runs(LIST) });
    expect(await screen.findByRole("heading", { level: 1, name: "Agent runs" })).toBeInTheDocument();
    const blocked = await screen.findByText("Blocked actions");
    expect(blocked.parentElement).toHaveTextContent("2");
    expect(screen.getByText("Running now").parentElement).toHaveTextContent("1");
  });

  it("lists each run with its agent, campaign, status, blocked count, cost and duration", async () => {
    renderWithApi(<RunsView />, { "GET /v1/control/runs": runs(LIST) });
    const table = await screen.findByRole("table", { name: /Your agent runs/ });
    expect(within(table).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Started",
      "Campaign",
      "Agent",
      "Status",
      "Blocked",
      "Cost",
      "Time",
    ]);
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(4);

    expect(rows[0]).toHaveTextContent("Acme Example Co");
    expect(rows[0]).toHaveTextContent("Staff Engineer");
    expect(rows[0]).toHaveTextContent("Writer");
    expect(rows[0]).toHaveTextContent("Running");
    expect(rows[0]).toHaveTextContent("USD 0.01");
    expect(rows[0]).toHaveTextContent("Still running"); // no end yet: not a zero duration

    expect(rows[1]).toHaveTextContent("Chaser");
    expect(rows[1]).toHaveTextContent("Succeeded");
    expect(rows[1]).toHaveTextContent("2"); // blocked actions
    expect(rows[1]).toHaveTextContent("USD 0.0030");
    expect(rows[1]).toHaveTextContent("3 s");

    expect(rows[2]).toHaveTextContent("Failed");
    expect(rows[2]).toHaveTextContent("4 m");
  });

  it("shows the nightly matching run as Matching, with no cost invented for it", async () => {
    renderWithApi(<RunsView />, { "GET /v1/control/runs": runs(LIST) });
    const table = await screen.findByRole("table", { name: /Your agent runs/ });
    const matching = within(table).getAllByRole("row")[4];
    expect(matching).toHaveTextContent("Scout");
    expect(matching).toHaveTextContent("Matching");
    expect(matching).toHaveTextContent("Nightly");
    expect(matching).toHaveTextContent("Not recorded");
    expect(within(matching).queryByRole("link")).not.toBeInTheDocument(); // the recorder replays campaign runs only
  });

  it("opens a campaign run in the recorder and links its campaign", async () => {
    renderWithApi(<RunsView />, { "GET /v1/control/runs": runs(LIST) });
    const table = await screen.findByRole("table", { name: /Your agent runs/ });
    const first = within(table).getAllByRole("row")[1];
    const links = within(first).getAllByRole("link");
    expect(links[0]).toHaveAttribute("href", `/control/recorder?run_id=${RUN_A}`);
    expect(within(first).getByRole("link", { name: "Acme Example Co" })).toHaveAttribute("href", `/app/campaigns/${CAMPAIGN}`);
  });

  it("says when there are more runs than the page holds", async () => {
    renderWithApi(<RunsView />, { "GET /v1/control/runs": runs(LIST, "next-page") });
    expect(await screen.findByText(/Showing your latest 100 runs/)).toBeInTheDocument();
  });

  it("explains an empty list in one sentence with a way to start a run", async () => {
    renderWithApi(<RunsView />, { "GET /v1/control/runs": runs([]) });
    expect(await screen.findByText(/Runs appear here once a match run or a campaign starts/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Jobs" })).toHaveAttribute("href", "/jobs");
    expect(screen.getByRole("link", { name: "Applications" })).toHaveAttribute("href", "/app/campaigns");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("shows what failed with a Retry that works", async () => {
    const user = userEvent.setup();
    let attempt = 0;
    renderWithApi(<RunsView />, {
      "GET /v1/control/runs": () => (++attempt === 1 ? fail(503, "dependency_unavailable") : runs(LIST)),
    });
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not load your agent runs.");
    expect(screen.getByRole("heading", { name: "Agent runs" })).toBeInTheDocument();
    await user.click(within(alert).getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("table", { name: /Your agent runs/ })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("sends someone whose session ended to sign in, and back here afterwards", async () => {
    renderWithApi(<RunsView />, { "GET /v1/control/runs": fail(401, "unauthenticated") });
    expect(await screen.findByText(/Your session has ended/)).toBeInTheDocument();
    expect(nav.replace).toHaveBeenCalledWith("/sign-in?next=%2Fcontrol%2Fruns");
  });

  it("returns to the page that shows the list when it is used elsewhere", async () => {
    renderWithApi(<RunsList next="/control/recorder" />, { "GET /v1/control/runs": fail(401, "unauthenticated") });
    await screen.findByText(/Your session has ended/);
    expect(nav.replace).toHaveBeenCalledWith("/sign-in?next=%2Fcontrol%2Frecorder");
  });

  it("shows a crew parked for the person as Waiting for you, not as running, and links to where to answer", async () => {
    const parked = run({ id: RUN_A, agent_role: "operator", status: "running", finished_at: null, duration_ms: null });
    const approval = { id: "ap1", kind: "submit_application", status: "pending", campaign_id: CAMPAIGN, summary: "", requested_at: "2026-11-22T09:20:00Z" };
    renderWithApi(<RunsView />, { "GET /v1/control/runs": runs([parked, run({ id: RUN_B, agent_role: "researcher" })]), "GET /v1/approvals": ok([approval]) });
    const table = await screen.findByRole("table", { name: /Your agent runs/ });
    const first = within(table).getAllByRole("row")[1];
    expect(within(first).getByText("Waiting for you")).toBeInTheDocument();
    expect(first).not.toHaveTextContent("Running");
    expect(within(first).getByRole("link", { name: "Review and approve" })).toHaveAttribute("href", `/app/campaigns/${CAMPAIGN}`);
    expect(screen.getByText("Running now").parentElement).toHaveTextContent("0");
    expect(screen.getAllByText("Waiting for you")).toHaveLength(2); // the header count and the run's pill
  });

  it("leaves a running run of another agent, or of a campaign nothing waits on, as running", async () => {
    const list = [
      run({ id: RUN_A, agent_role: "researcher", status: "running", finished_at: null, duration_ms: null }), // same campaign, not the agent that proposed
      run({ id: RUN_B, agent_role: "operator", status: "running", finished_at: null, duration_ms: null, campaign: { id: "other", title: "T", company_name: "Other Co" } }),
    ];
    const approval = { id: "ap1", kind: "submit_application", status: "pending", campaign_id: CAMPAIGN, summary: "", requested_at: "2026-11-22T09:20:00Z" };
    renderWithApi(<RunsView />, { "GET /v1/control/runs": runs(list), "GET /v1/approvals": ok([approval]) });
    const table = await screen.findByRole("table", { name: /Your agent runs/ });
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows[0]).toHaveTextContent("Running");
    expect(rows[1]).toHaveTextContent("Running");
    expect(screen.getByText("Running now").parentElement).toHaveTextContent("2");
    expect(screen.queryByText("Waiting for you")).not.toBeInTheDocument();
  });

  it("keeps showing runs as they are when the approvals cannot be read", async () => {
    renderWithApi(<RunsView />, { "GET /v1/control/runs": runs(LIST), "GET /v1/approvals": fail(500, "internal_error") });
    const table = await screen.findByRole("table", { name: /Your agent runs/ });
    expect(within(table).getAllByRole("row")[1]).toHaveTextContent("Running");
  });

  it("gives a failed campaign run a link to its recorder, because the API gives no reason", async () => {
    renderWithApi(<RunsView />, { "GET /v1/control/runs": runs(LIST), "GET /v1/approvals": ok([]) });
    const table = await screen.findByRole("table", { name: /Your agent runs/ });
    const failed = within(table).getAllByRole("row")[3];
    expect(failed).toHaveTextContent("Failed");
    expect(within(failed).getByRole("link", { name: "See what happened" })).toHaveAttribute("href", `/control/recorder?run_id=${RUN_C}`);
  });
});
