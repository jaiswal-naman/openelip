import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { decisionView, evidence, matchView, todayMatches } from "@/features/matches/testing";
import { ok, renderWithApi } from "@/test/render";
import { HomeView } from "./HomeView";

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/app/today",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: nav.push, replace: vi.fn(), refresh: vi.fn() }),
}));

beforeEach(() => nav.push.mockReset());

const CAMPAIGN = "ca63d5b2-1c3a-41fa-99ef-853c2ab60e49";
const approval = { id: "a1", kind: "submit_application", status: "pending", campaign_id: CAMPAIGN, summary: "Proposed submit application.", requested_at: "2026-11-28T14:16:27Z" };
const board = { columns: [{ stage: "review", campaigns: [{ id: CAMPAIGN, company_name: "Databricks" }] }] };
const held = [
  decisionView({ decision_id: "d1", outcome: "withheld", reason_codes: ["weak_fit"], constraint: null, job: { ...decisionView().job, id: 1 } }),
  decisionView({ decision_id: "d2", outcome: "withheld", reason_codes: ["weak_fit"], constraint: null, job: { ...decisionView().job, id: 2 } }),
  decisionView({ decision_id: "d3", outcome: "withheld", reason_codes: ["required_not_met"], constraint: null, job: { ...decisionView().job, id: 3 } }),
  decisionView({ decision_id: "d4", outcome: "withheld", reason_codes: ["injection_suspected"], constraint: null, job: { ...decisionView().job, id: 4 } }),
];

function routes(over: Record<string, Response> = {}) {
  return {
    "GET /v1/matches": ok(todayMatches({ local_date: "2026-11-28", run: { ...todayMatches().run!, filtered: 0 } })),
    "GET /v1/decisions": ok(held),
    "GET /v1/approvals": ok([approval]),
    "GET /v1/campaigns": ok(board),
    "GET /v1/briefs": ok([]),
    ...over,
  };
}

describe("Home", () => {
  it("greets the person under the day's date", async () => {
    renderWithApi(<HomeView date={null} />, routes());
    expect(await screen.findByText("Saturday, Nov 28")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Good (morning|afternoon|evening)\.$/);
  });

  it("draws each match's required items met as a meter with the numbers in its name, linking to the match", async () => {
    const extra = [...evidence(), { ...evidence()[0], requirement: { ...evidence()[0].requirement, id: 99 }, verdict: "partly_met" as const }];
    renderWithApi(<HomeView date={null} />, routes({ "GET /v1/matches": ok(todayMatches({ local_date: "2026-11-28", matches: [matchView({ evidence: extra })] })) }));
    const fit = await screen.findByRole("region", { name: "Fit across today's five" });
    expect(await within(fit).findByRole("img", { name: "2 of 3 required items met" })).toBeInTheDocument();
    expect(within(fit).getByRole("link", { name: /Initech Demo/ })).toHaveAttribute("href", expect.stringMatching(/^\/app\/matches\//));
    expect(within(fit).getByRole("link", { name: /All matches/ })).toHaveAttribute("href", "/app/today?view=matches");
  });

  it("groups everything screened out by every reason that occurs, not a fixed four", async () => {
    renderWithApi(<HomeView date={null} />, routes());
    const panel = await screen.findByRole("region", { name: "Screened out" });
    const donut = await within(panel).findByRole("img", { name: /^4 roles held back after the AI check/ });
    expect(donut.getAttribute("aria-label")).toContain("2 Weak fit");
    expect(donut.getAttribute("aria-label")).toContain("1 A required item is not met");
    expect(donut.getAttribute("aria-label")).toContain("1 Withheld: the posting tried to instruct the AI");
    expect(panel).toHaveTextContent("4 roles, each with a reason");
  });

  it("keeps what your rules removed out of the ring, as its own line, so thousands never hide the checked reasons", async () => {
    renderWithApi(<HomeView date={null} />, routes({ "GET /v1/decisions": ok([...held, decisionView({ decision_id: "d5", outcome: "filtered", reason_codes: ["hard_constraint"], job: { ...decisionView().job, id: 5 } })]) }));
    const panel = await screen.findByRole("region", { name: "Screened out" });
    const donut = await within(panel).findByRole("img", { name: /^4 roles held back after the AI check/ });
    expect(donut.getAttribute("aria-label")).not.toContain("Filtered by your constraints");
    expect(within(panel).getByRole("link", { name: /Removed by your rules first\s*1$/ })).toBeInTheDocument();
    expect(panel).toHaveTextContent("5 roles, each with a reason");
  });

  it("offers Review packet, never Approve, and opens the packet (DECISIONS 1)", async () => {
    renderWithApi(<HomeView date={null} />, routes());
    const needs = await screen.findByRole("region", { name: "Needs you" });
    const review = await within(needs).findByRole("link", { name: "Review packet for Databricks" });
    expect(review).toHaveAttribute("href", `/app/campaigns/${CAMPAIGN}?tab=packet`);
    expect(within(needs).queryByRole("button", { name: /Approve/ })).not.toBeInTheDocument();
    expect(within(needs).getByText("1 decision")).toBeInTheDocument();
  });

  it("says all clear when nothing waits", async () => {
    renderWithApi(<HomeView date={null} />, routes({ "GET /v1/approvals": ok([]) }));
    const needs = await screen.findByRole("region", { name: "Needs you" });
    expect(await within(needs).findByText("all clear")).toBeInTheDocument();
  });

  it("says why the day is empty and links to the day before when no run has finished", async () => {
    renderWithApi(<HomeView date={null} />, routes({ "GET /v1/matches": ok(todayMatches({ local_date: "2026-11-29", run: null, matches: [] })) }));
    expect(await screen.findByText(/No match run has finished for this day yet/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See the day before" })).toHaveAttribute("href", "/app/today?date=2026-11-28");
  });

  it("puts a suggested question in the box, and sends the question to the agent page", async () => {
    const user = userEvent.setup();
    renderWithApi(<HomeView date={null} />, routes());
    await user.click(await screen.findByRole("button", { name: "Why were 4 roles screened out?" }));
    expect(screen.getByRole("textbox", { name: "Ask your agent" })).toHaveValue("Why were 4 roles screened out?");
    await user.click(screen.getByRole("button", { name: "Send to the agent" }));
    expect(nav.push).toHaveBeenCalledWith(`/app/agent?q=${encodeURIComponent("Why were 4 roles screened out?")}`);
  });
});
