import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Run } from "@/lib/api/types";
import { fail, ok, renderWithApi } from "@/test/render";
import { blockedHref, blockedLine, reviewHref, RunsView } from "./RunsView";
import { bucketOf, countBuckets, formatRunDuration } from "./RunsViewParts";

const nav = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: nav.replace, push: vi.fn(), refresh: vi.fn() }) }));

// Invented ids, companies and figures
const CAMPAIGN = "5c9d1e3f-4a6b-4c8d-8e2f-a3b4c5d6e780";
const OTHER = "5c9d1e3f-4a6b-4c8d-8e2f-a3b4c5d6e781";
const RUN_A = "11111111-2222-4333-8444-555555555551";
const RUN_B = "11111111-2222-4333-8444-555555555552";
const RUN_C = "11111111-2222-4333-8444-555555555553";
const RUN_D = "11111111-2222-4333-8444-555555555554";
const RUN_E = "11111111-2222-4333-8444-555555555555";

const run = (over: Partial<Run> = {}): Run => ({
  id: RUN_A,
  source: "campaign",
  campaign: { id: CAMPAIGN, title: "Staff Engineer", company_name: "Acme Example Co" },
  agent_role: "writer",
  status: "succeeded",
  blocked: 0,
  waiting_for_approval: false,
  cost_usd: "0.090000",
  trigger: null,
  started_at: "2026-11-22T09:14:02Z",
  finished_at: "2026-11-22T09:14:43Z",
  duration_ms: 41000,
  ...over,
});
const runs = (list: unknown[], next_cursor: string | null = null) => ok({ runs: list, server_time: "2026-11-22T10:00:00Z", next_cursor });

const LIST = [
  run({ id: RUN_A, agent_role: "operator", status: "running", blocked: 1, finished_at: null, duration_ms: null, cost_usd: "0.000200" }),
  run({ id: RUN_E, agent_role: "operator", status: "running", waiting_for_approval: true, finished_at: null, duration_ms: null, campaign: { id: OTHER, title: "Backend", company_name: "Globex Example" } }),
  run({ id: RUN_B, agent_role: "chaser", cost_usd: "0.003000", duration_ms: 3000 }),
  run({ id: RUN_C, agent_role: "researcher", status: "failed", duration_ms: 245000 }),
  run({ id: RUN_D, source: "matching", campaign: null, agent_role: "scout", cost_usd: null, trigger: "nightly", duration_ms: 240000 }),
];

beforeEach(() => nav.replace.mockReset());

describe("where a run stands", () => {
  it("puts a run flagged waiting_for_approval in its own bucket, and counts each run once", () => {
    expect(bucketOf(LIST[1])).toBe("waiting");
    expect(bucketOf(LIST[0])).toBe("running");
    expect(bucketOf(run({ status: "failed", waiting_for_approval: true }))).toBe("failed");
    expect(countBuckets(LIST)).toEqual({ succeeded: 2, running: 1, waiting: 1, failed: 1, cancelled: 0 });
  });

  it("words durations, and a run with no end as still running", () => {
    expect(formatRunDuration({ duration_ms: null, status: "running" }, "en-US")).toBe("Still running");
    expect(formatRunDuration({ duration_ms: 3000, status: "succeeded" }, "en-US")).toBe("3\u00a0s"); // a no-break space keeps the unit with its number
    expect(formatRunDuration({ duration_ms: 65 * 60_000, status: "succeeded" }, "en-US")).toBe("1 h 5 m");
  });

  it("says where blocked actions are, and where to review or explain them", () => {
    expect(blockedLine(LIST)).toBe("1 blocked action, on the running Acme Example Co operator");
    expect(blockedLine([run({ blocked: 2 }), run({ blocked: 1 })])).toBe("3 blocked actions, across 2 runs");
    expect(blockedLine([run()])).toBeNull();
    expect(reviewHref(LIST[1])).toBe(`/app/campaigns/${OTHER}?tab=packet`);
    expect(reviewHref(run({ agent_role: "chaser" }))).toBe(`/app/campaigns/${CAMPAIGN}?tab=follow-ups`);
    expect(reviewHref(LIST[4])).toBeNull();
    expect(blockedHref(LIST[0])).toBe(`/app/campaigns/${CAMPAIGN}?tab=packet`);
    expect(blockedHref(run({ id: RUN_B, agent_role: "chaser" }))).toBe(`/control/recorder?run_id=${RUN_B}`);
  });
});

describe("the agent runs page", () => {
  it("titles itself and sums the runs by where they stand, with the numbers in the bar's name", async () => {
    renderWithApi(<RunsView />, { "GET /v1/control/runs": runs(LIST) });
    expect(await screen.findByRole("heading", { level: 1, name: "Agent runs" })).toBeInTheDocument();
    const status = await screen.findByRole("region", { name: "Run status" });
    expect(status).toHaveTextContent("All 5 runs, by where they stand");
    expect(status).toHaveTextContent("runs · 1 running now");
    expect(within(status).getByRole("img")).toHaveAccessibleName("5 runs: 2 succeeded, 1 running, 1 waiting for you, 1 failed");
    expect(status).toHaveTextContent("1 blocked action, on the running Acme Example Co operator");
    expect(within(status).getByRole("link", { name: /Replay a run/ })).toHaveAttribute("href", "/control/recorder");
  });

  it("lists what waits on the person with Review, and a running run with a blocked action with See why", async () => {
    renderWithApi(<RunsView />, { "GET /v1/control/runs": runs(LIST) });
    const waiting = await screen.findByRole("region", { name: "Waiting for you" });
    expect(waiting).toHaveTextContent("Operators paused for your approval");
    expect(within(waiting).getByRole("link", { name: "Review Globex Example" })).toHaveAttribute("href", `/app/campaigns/${OTHER}?tab=packet`);
    expect(waiting).toHaveTextContent("1 blocked action · operator still running");
    expect(within(waiting).getByRole("link", { name: "See why, Acme Example Co" })).toHaveAttribute("href", `/app/campaigns/${CAMPAIGN}?tab=packet`);
  });

  it("says so when nothing waits on the person", async () => {
    renderWithApi(<RunsView />, { "GET /v1/control/runs": runs([run()]) });
    const waiting = await screen.findByRole("region", { name: "Waiting for you" });
    expect(waiting).toHaveTextContent("Nothing is waiting for you.");
    expect(screen.getByRole("region", { name: "Run status" })).not.toHaveTextContent("blocked action");
  });

  it("lists each run with its agent, campaign, status, blocked count, cost and duration", async () => {
    renderWithApi(<RunsView />, { "GET /v1/control/runs": runs(LIST) });
    const table = await screen.findByRole("table", { name: /Your agent runs/ });
    expect(within(table).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["Started", "Campaign", "Agent", "Status", "Blocked", "Cost", "Time"]);
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(5);

    expect(rows[0]).toHaveTextContent("09:14");
    expect(rows[0]).toHaveTextContent("22 Nov");
    expect(rows[0]).toHaveTextContent("Acme Example Co");
    expect(rows[0]).toHaveTextContent("Staff Engineer");
    expect(rows[0]).toHaveTextContent("Operator");
    expect(rows[0]).toHaveTextContent("Running");
    expect(within(rows[0]).getByRole("link", { name: "1 blocked action" })).toHaveAttribute("href", `/app/campaigns/${CAMPAIGN}?tab=packet`);
    expect(rows[0]).toHaveTextContent("USD 0.0002");
    expect(rows[0]).toHaveTextContent("Still running"); // no end yet: not a zero duration

    expect(rows[1]).toHaveTextContent("Waiting for you");
    expect(rows[1]).not.toHaveTextContent("Running");
    expect(within(rows[1]).getByRole("link", { name: "Review and approve" })).toHaveAttribute("href", `/app/campaigns/${OTHER}?tab=packet`);

    expect(rows[2]).toHaveTextContent("Chaser");
    expect(rows[2]).toHaveTextContent("Succeeded");
    expect(rows[2]).toHaveTextContent("USD 0.0030");
    expect(rows[2]).toHaveTextContent("3 s");

    expect(rows[3]).toHaveTextContent("Failed");
    expect(rows[3]).toHaveTextContent("4 m");
    // The API gives no reason for a failed run, so the recorder is the way to find out
    expect(within(rows[3]).getByRole("link", { name: "See what happened" })).toHaveAttribute("href", `/control/recorder?run_id=${RUN_C}`);
  });

  it("shows the nightly matching run as Matching, with no cost invented and nothing to replay", async () => {
    renderWithApi(<RunsView />, { "GET /v1/control/runs": runs(LIST) });
    const table = await screen.findByRole("table", { name: /Your agent runs/ });
    const matching = within(table).getAllByRole("row")[5];
    expect(matching).toHaveTextContent("Scout");
    expect(matching).toHaveTextContent("Matching");
    expect(matching).toHaveTextContent("Nightly");
    expect(matching).toHaveTextContent("Not recorded");
    expect(within(matching).queryByRole("link")).not.toBeInTheDocument(); // the recorder replays campaign runs only
  });

  it("opens a campaign run in the recorder and links its campaign's timeline", async () => {
    renderWithApi(<RunsView />, { "GET /v1/control/runs": runs(LIST) });
    const table = await screen.findByRole("table", { name: /Your agent runs/ });
    const first = within(table).getAllByRole("row")[1];
    expect(within(first).getByRole("link", { name: /Replay the run started 22 Nov 09:14/ })).toHaveAttribute("href", `/control/recorder?run_id=${RUN_A}`);
    expect(within(first).getByRole("link", { name: "Acme Example Co" })).toHaveAttribute("href", `/app/campaigns/${CAMPAIGN}?tab=timeline`);
  });

  it("filters the table by campaign with pressed pills that carry their counts", async () => {
    const user = userEvent.setup();
    renderWithApi(<RunsView />, { "GET /v1/control/runs": runs(LIST) });
    const pills = await screen.findByRole("group", { name: "Filter runs by campaign" });
    expect(within(pills).getAllByRole("button").map((button) => button.textContent)).toEqual(["All5", "Acme Example Co3", "Globex Example1", "Matching1"]);
    expect(within(pills).getByRole("button", { name: /All/ })).toHaveAttribute("aria-pressed", "true");
    await user.click(within(pills).getByRole("button", { name: /Globex/ }));
    expect(within(pills).getByRole("button", { name: /Globex/ })).toHaveAttribute("aria-pressed", "true");
    const table = screen.getByRole("table", { name: /Your agent runs/ });
    expect(within(table).getAllByRole("row")).toHaveLength(2);
    await user.click(within(pills).getByRole("button", { name: /Matching/ }));
    expect(within(table).getAllByRole("row")[1]).toHaveTextContent("Matching");
  });

  it("names the day and the viewer's zone the times are in", async () => {
    renderWithApi(<RunsView />, { "GET /v1/control/runs": runs(LIST) });
    const all = await screen.findByRole("region", { name: "All runs" });
    expect(all).toHaveTextContent("Newest first · all on 22 Nov · times in GMT");
  });

  it("says when there are more runs than the page holds", async () => {
    renderWithApi(<RunsView />, { "GET /v1/control/runs": runs(LIST, "next-page") });
    expect(await screen.findByText(/Showing your latest 100 runs/)).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Run status" })).toHaveTextContent("Your latest 5 runs, by where they stand");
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
});
