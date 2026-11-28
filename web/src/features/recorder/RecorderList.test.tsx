import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Run } from "@/lib/api/types";
import { fail, ok, renderWithApi } from "@/test/render";
import { axisOf, lanesOf, newestDay, RecorderList } from "./RecorderList";

const nav = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: nav.replace, push: vi.fn(), refresh: vi.fn() }) }));

// Invented ids, companies and figures
const ACME = { id: "5c9d1e3f-4a6b-4c8d-8e2f-a3b4c5d6e780", title: "Staff Engineer", company_name: "Acme Example Co" };
const GLOBEX = { id: "5c9d1e3f-4a6b-4c8d-8e2f-a3b4c5d6e781", title: "Backend", company_name: "Globex Example" };
let n = 0;
const run = (over: Partial<Run> = {}): Run => ({
  id: `11111111-2222-4333-8444-5555555555${String(++n).padStart(2, "0")}`,
  source: "campaign",
  campaign: ACME,
  agent_role: "writer",
  status: "succeeded",
  blocked: 0,
  waiting_for_approval: false,
  cost_usd: "0.010000",
  trigger: null,
  started_at: "2026-11-28T15:06:00Z",
  finished_at: "2026-11-28T15:06:13Z",
  duration_ms: 13300,
  ...over,
});

const LIST = [
  run({ agent_role: "operator", status: "running", blocked: 1, started_at: "2026-11-28T15:06:30Z", finished_at: null, duration_ms: null }),
  run({ started_at: "2026-11-28T15:06:10Z" }),
  run({ agent_role: "operator", status: "running", waiting_for_approval: true, campaign: GLOBEX, started_at: "2026-11-28T14:50:00Z", finished_at: null, duration_ms: null }),
  run({ source: "matching", campaign: null, agent_role: "scout", cost_usd: null, trigger: "on_demand", status: "failed", started_at: "2026-11-28T14:11:00Z" }),
  run({ campaign: GLOBEX, started_at: "2026-11-27T09:00:00Z" }),
];
const runs = (list: Run[], next_cursor: string | null = null) => ok({ runs: list, server_time: "2026-11-28T16:00:00Z", next_cursor });
const UTC = { locale: "en-US", timeZone: "UTC" };

beforeEach(() => nav.replace.mockReset());

describe("the start-time chart's geometry", () => {
  it("draws the newest day only", () => {
    expect(newestDay(LIST, UTC)).toHaveLength(4);
  });

  it("rounds the span out to an even step with at most six intervals", () => {
    const at = (time: string) => Date.parse(`2026-11-28T${time}Z`);
    const axis = axisOf(at("14:11:00"), at("15:06:30"));
    expect(new Date(axis.from).toISOString()).toBe("2026-11-28T14:10:00.000Z");
    expect(new Date(axis.to).toISOString()).toBe("2026-11-28T15:10:00.000Z");
    expect(axis.step).toBe(10 * 60_000);
  });

  it("gives each campaign a lane, oldest first, and stacks runs started in the same minute", () => {
    const day = newestDay(LIST, UTC);
    const axis = axisOf(Date.parse(day[day.length - 1].started_at), Date.parse(day[0].started_at));
    const { lanes } = lanesOf(day, axis.from, axis.to);
    expect(lanes.map((lane) => lane.label)).toEqual(["Matching", "Globex Example", "Acme Example Co"]);
    const acme = lanes[2].dots;
    expect(acme[0].x).toBe(acme[1].x); // 15:06:10 and 15:06:30 share a column
    expect(acme.map((dot) => dot.y)).toEqual([-4.5, 4.5]);
  });
});

describe("the flight recorder's run list", () => {
  it("charts when each run started, with the counts in its name and legend", async () => {
    renderWithApi(<RecorderList />, { "GET /v1/control/runs": runs(LIST) });
    expect(await screen.findByRole("heading", { level: 1, name: "Flight recorder" })).toBeInTheDocument();
    const chart = await screen.findByRole("region", { name: "When each run started" });
    expect(chart).toHaveTextContent("28 Nov, 14:10 to 15:10 GMT+0 · one dot per run · newest day");
    expect(within(chart).getByRole("img")).toHaveAccessibleName(/Run start times on 28 Nov\. Matching: 14:11 \(failed\); Globex Example: 14:50 \(waiting for you\); Acme Example Co: 15:06 \(succeeded\), 15:06 \(running\)\./);
    expect(within(chart).getByRole("list")).toHaveAccessibleName("4 runs: 1 succeeded, 1 running, 1 waiting for you, 1 failed");
    expect(within(chart).getByRole("link", { name: /Agent runs/ })).toHaveAttribute("href", "/control/runs");
  });

  it("lists the runs by day, each campaign run a link to its replay and matching runs not", async () => {
    renderWithApi(<RecorderList />, { "GET /v1/control/runs": runs(LIST) });
    const list = await screen.findByRole("region", { name: "Runs" });
    expect(within(list).getAllByRole("heading", { level: 3 }).map((day) => day.textContent)).toEqual(["28 Nov · GMT+0", "27 Nov · GMT+0"]);
    const links = within(list).getAllByRole("link");
    expect(links).toHaveLength(4);
    expect(links[0]).toHaveAttribute("href", `/control/recorder?run_id=${LIST[0].id}`);
    expect(links[0]).toHaveAccessibleName("Replay: Acme Example Co, Operator, started 28 Nov 15:06, running");
    expect(links[0]).toHaveTextContent("1 blocked");
    expect(links[2]).toHaveTextContent("Waiting for you");
    expect(list).toHaveTextContent("Matching");
    expect(list).toHaveTextContent("On request");
    expect(list).toHaveTextContent("Not recorded");
  });

  it("filters by where a run stands", async () => {
    const user = userEvent.setup();
    renderWithApi(<RecorderList />, { "GET /v1/control/runs": runs(LIST) });
    const pills = await screen.findByRole("group", { name: "Filter runs by status" });
    expect(within(pills).getAllByRole("button").map((button) => button.textContent)).toEqual(["All5", "Succeeded2", "Running1", "Waiting for you1", "Failed1"]);
    await user.click(within(pills).getByRole("button", { name: /Waiting for you/ }));
    const list = screen.getByRole("region", { name: "Runs" });
    expect(within(list).getAllByRole("link")).toHaveLength(1);
    expect(within(list).getByRole("link")).toHaveTextContent("Globex Example");
  });

  it("explains an empty recorder", async () => {
    renderWithApi(<RecorderList />, { "GET /v1/control/runs": runs([]) });
    expect(await screen.findByText(/Nothing to replay yet/)).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("sends someone whose session ended to sign in, and back here afterwards", async () => {
    renderWithApi(<RecorderList />, { "GET /v1/control/runs": fail(401, "unauthenticated") });
    expect(await screen.findByText(/Your session has ended/)).toBeInTheDocument();
    expect(nav.replace).toHaveBeenCalledWith("/sign-in?next=%2Fcontrol%2Frecorder");
  });
});
