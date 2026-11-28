import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ok, renderWithApi } from "@/test/render";
import { RecorderView } from "./RecorderView";

const replace = vi.fn();
let search = "step=2";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/control/recorder",
  useSearchParams: () => new URLSearchParams(search),
}));

const row = (id: number, over: Record<string, unknown> = {}) => ({
  id, run_id: "r", seq: id, created_at: "2026-11-23T09:00:00Z", agent_role: "chaser", kind: "outside_action", action_type: "send_follow_up",
  status: "scheduled", summary: `Step ${id}`, outcome_code: null, cost_usd: "0.001000", evidence_count: 1, checks: [], approval: null, decided_at: null, executed_at: null, ...over,
});
const entry = {
  id: 2, run_id: "r", seq: 2, created_at: "2026-11-23T09:00:00Z", agent_role: "chaser", campaign_id: "c1", kind: "outside_action", action_type: "send_follow_up", status: "blocked",
  summary: "Follow-up 2", inputs: {}, evidence: [], payload: { to: "hiring@globex.example", subject: "Hello", body: "Draft body." }, policy_decision: "deny", policy_version: "p1",
  undo_until: null, executed_at: null, outcome_code: "dial_never", cost_usd: "0.002000",
  checks: [{ id: 1, check: "scope", passed: false, reason_code: "dial_never", details: {}, checked_at: "2026-11-23T09:00:00Z" }, { id: 2, check: "budget", passed: true, reason_code: null, details: {}, checked_at: "2026-11-23T09:00:00Z" }],
  approval: null, model_calls: [{ id: 1, task: "chaser.draft", prompt_version: "v1", outcome: "ok", cost_microusd: 2000 }],
};

describe("RecorderView", () => {
  it("lists steps with a filled Blocked pill and shows the selected step in full", async () => {
    search = "step=2";
    renderWithApi(<RecorderView campaignId="c1" />, {
      "GET /v1/control/recorder": ok([row(1, { kind: "model_call", agent_role: "researcher" }), row(2, { status: "blocked", outcome_code: "dial_never" }), row(3)]),
      "GET /v1/control/recorder/2": ok(entry),
    });
    const list = await screen.findByRole("navigation", { name: "Steps" });
    expect(within(list).getAllByText("Blocked")).toHaveLength(1);
    expect(within(list).getByText(/You set this kind of action to never/)).toBeInTheDocument();
    const selected = await screen.findByRole("article", { name: "Selected step" });
    expect(within(selected).getByText("hiring@globex.example (you typed)")).toBeInTheDocument();
    expect(within(selected).getByText("Not allowed")).toBeInTheDocument();
    expect(within(selected).getByText("USD 0.002000")).toBeInTheDocument();
    // The Guardian's checks are a small table: the scope check really covers the recipient, the employer and restricted data
    const checks = within(selected).getByRole("table", { name: "Guardian checks and their verdicts" });
    expect(within(checks).getByRole("row", { name: /Recipient, employer and data limits/ })).toHaveTextContent("Blocked");
    expect(within(checks).getByRole("row", { name: /Budget/ })).toHaveTextContent("Passed");
    expect(within(selected).getByText("Show the draft")).toBeInTheDocument();
  });

  it("shows each check once, with its latest verdict, when the Guardian checked the step more than once", async () => {
    search = "step=2";
    // Checked when proposed (scope blocked) and again before release (scope passed): the later round decided
    const twice = {
      ...entry,
      checks: [
        { id: 1, check: "scope", passed: false, reason_code: "dial_never", details: {}, checked_at: "2026-11-23T09:00:00Z" },
        { id: 2, check: "budget", passed: true, reason_code: null, details: {}, checked_at: "2026-11-23T09:00:00Z" },
        { id: 3, check: "scope", passed: true, reason_code: null, details: {}, checked_at: "2026-11-23T10:00:00Z" },
        { id: 4, check: "budget", passed: true, reason_code: null, details: {}, checked_at: "2026-11-23T10:00:00Z" },
      ],
    };
    renderWithApi(<RecorderView campaignId="c1" />, {
      "GET /v1/control/recorder": ok([row(1), row(2)]),
      "GET /v1/control/recorder/2": ok(twice),
    });
    const selected = await screen.findByRole("article", { name: "Selected step" });
    const checks = within(selected).getByRole("table", { name: "Guardian checks and their verdicts" });
    expect(within(checks).getAllByRole("row")).toHaveLength(3); // the head and one row per check
    expect(within(checks).getByRole("row", { name: /Recipient, employer and data limits/ })).toHaveTextContent("Passed");
    expect(within(selected).getByText("Checked 2 times on this step. The latest verdict of each check is shown.")).toBeInTheDocument();
  });

  it("moves with Next, Previous, First and Last in the address", async () => {
    search = "step=2";
    const user = userEvent.setup();
    renderWithApi(<RecorderView campaignId="c1" />, {
      "GET /v1/control/recorder": ok([row(1), row(2), row(3)]),
      "GET /v1/control/recorder/2": ok(entry),
    });
    await screen.findByText("Step 2 of 3");
    await user.click(screen.getByRole("button", { name: "Next step" }));
    expect(replace).toHaveBeenLastCalledWith("/control/recorder?step=3", { scroll: false });
    await user.click(screen.getByRole("button", { name: "First" }));
    expect(replace).toHaveBeenLastCalledWith("/control/recorder?step=1", { scroll: false });
  });

  it("replays one run from its id: asks for run_id, links its steps by run_id, and goes back to the runs", async () => {
    search = "step=2";
    const { calls } = renderWithApi(<RecorderView runId="22222222-3333-4444-8555-666666666666" />, {
      "GET /v1/control/recorder": ok([row(1), row(2), row(3)]),
      "GET /v1/control/recorder/2": ok(entry),
    });
    const list = await screen.findByRole("navigation", { name: "Steps" });
    const query = new URL(calls[0].url).searchParams;
    expect(query.get("run_id")).toBe("22222222-3333-4444-8555-666666666666");
    expect(query.get("campaign_id")).toBeNull();
    expect(within(list).getAllByRole("link")[2]).toHaveAttribute("href", "/control/recorder?run_id=22222222-3333-4444-8555-666666666666&step=3");
    expect(screen.getByRole("link", { name: "Back to agent runs" })).toHaveAttribute("href", "/control/runs");
    expect(await screen.findByRole("article", { name: "Selected step" })).toBeInTheDocument();
  });

  it("titles a run's replay by its last step, with a breadcrumb, the stat tiles and the selected step marked", async () => {
    search = "step=2";
    renderWithApi(<RecorderView runId="22222222-3333-4444-8555-666666666666" />, {
      "GET /v1/control/recorder": ok([row(1, { kind: "model_call", cost_usd: "0.010000" }), row(2, { status: "blocked", outcome_code: "dial_never" }), row(3, { summary: "Drafted the follow-up." })]),
      "GET /v1/control/recorder/2": ok(entry),
    });
    expect(await screen.findByRole("heading", { level: 1, name: "Drafted the follow-up." })).toBeInTheDocument();
    const crumb = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumb).getByRole("link", { name: "Flight recorder" })).toHaveAttribute("href", "/control/recorder");
    expect(crumb).toHaveTextContent("Chaser run");
    const tiles = screen.getByText("Outside actions").closest("dl") as HTMLElement;
    expect(tiles).toHaveAttribute("aria-label", "This replay in numbers");
    expect(tiles).toHaveTextContent("Steps3");
    expect(tiles).toHaveTextContent("Outside actions2");
    expect(tiles).toHaveTextContent("Blocked1");
    expect(tiles).toHaveTextContent("Model costUSD 0.012000");
    const steps = screen.getByRole("navigation", { name: "Steps" });
    expect(within(steps).getAllByRole("link")[1]).toHaveAttribute("aria-current", "step");
    const selected = await screen.findByRole("article", { name: "Selected step" });
    expect(within(selected).getByRole("link", { name: "chaser.draft, in Costs" })).toHaveAttribute("href", "/control/costs");
  });

  it("keeps the recorder's own title and goes back to the campaign when it replays one", async () => {
    search = "";
    renderWithApi(<RecorderView campaignId="c1" />, { "GET /v1/control/recorder": ok([row(1)]), "GET /v1/control/recorder/1": ok({ ...entry, id: 1 }) });
    expect(await screen.findByRole("heading", { level: 1, name: "Flight recorder" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to the campaign" })).toHaveAttribute("href", "/app/campaigns/c1?tab=timeline");
  });

  it("says when a run has nothing recorded", async () => {
    search = "";
    renderWithApi(<RecorderView runId="22222222-3333-4444-8555-666666666666" />, { "GET /v1/control/recorder": ok([]) });
    expect(await screen.findByText("Nothing was recorded for this run yet.")).toBeInTheDocument();
  });

  it("words a failed page read in the list and in the step's outcome, never as a bare code or an unexplained refusal", async () => {
    search = "step=1";
    const failed = row(1, { kind: "tool_call", agent_role: "researcher", action_type: null, status: "recorded", summary: "Fetched a public page: redirect_off_allowlist.", outcome_code: "redirect_off_allowlist" });
    renderWithApi(<RecorderView campaignId="c1" />, {
      "GET /v1/control/recorder": ok([failed]),
      "GET /v1/control/recorder/1": ok({ ...entry, id: 1, kind: "tool_call", agent_role: "researcher", action_type: null, status: "recorded", summary: failed.summary, outcome_code: "redirect_off_allowlist", checks: [], payload: null, model_calls: [] }),
    });
    const list = await screen.findByRole("navigation", { name: "Steps" });
    expect(within(list).getByText("A public page could not be read: the site sent the request to an address outside the company's site.")).toBeInTheDocument();
    const selected = await screen.findByRole("article", { name: "Selected step" });
    expect(within(selected).getByText("Recorded")).toBeInTheDocument();
    expect(within(selected).getByText("The site sent the request to an address outside the company's site.")).toBeInTheDocument();
    expect(selected).not.toHaveTextContent("This did not go ahead");
    expect(selected).not.toHaveTextContent("redirect_off_allowlist");
  });
});
