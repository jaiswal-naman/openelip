import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ok, renderWithApi } from "@/test/render";
import { Board } from "./Board";
import { CampaignsTitle } from "./CampaignsTitle";

const replace = vi.fn();
let search = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  usePathname: () => "/app/campaigns",
  useSearchParams: () => new URLSearchParams(search),
}));

const card = (over: Record<string, unknown>) => ({
  id: "c1",
  title: "Platform Engineer",
  company_name: "Globex Demo",
  from_introduction: false,
  paused_at: null,
  pause_reason: null,
  closed_reason: null,
  next_step: { step_key: "research", agent_role: "researcher", text: "Building a cited company dossier." },
  pending_approvals: 0,
  last_activity_at: "2026-11-23T09:30:00Z",
  ...over,
});
const stages = ["researching", "needs_you", "applied", "talking", "interview", "offer"];
const board = (cards: Record<string, unknown[]> = {}, closed?: { campaigns: unknown[]; total: number }) =>
  ok({
    columns: [
      ...stages.map((stage) => ({ stage, campaigns: cards[stage] ?? [] })),
      ...(closed === undefined ? [] : [{ stage: "closed", ...closed }]),
    ],
  });

beforeEach(() => {
  search = "";
  replace.mockClear();
});

describe("Board", () => {
  it("says there are no campaigns yet and points at the matches", async () => {
    renderWithApi(<Board />, { "GET /v1/campaigns": board() });
    expect(await screen.findByText(/No campaigns yet/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See your matches" })).toHaveAttribute("href", "/app/today?view=matches");
  });

  it("draws the stage columns with Needs you first, counts, and Nothing here for empty ones", async () => {
    renderWithApi(<Board />, {
      "GET /v1/campaigns": board({ needs_you: [card({ id: "c", title: "Packet One", pending_approvals: 1, next_step: { step_key: "packet", agent_role: "operator", text: "Your application packet is ready for review." } })] }),
    });
    const needs = await screen.findByRole("region", { name: "Needs you, 1 campaign" });
    const regions = screen.getAllByRole("region").filter((region) => region.tagName === "SECTION" && region.getAttribute("aria-label")?.includes(","));
    expect(regions.map((region) => region.getAttribute("aria-label"))).toEqual([
      "Needs you, 1 campaign",
      "Researching, none",
      "Applied, none",
      "Talking, none",
      "Interview, none",
      "Offer, none",
    ]);
    expect(within(needs).getByRole("link", { name: "Packet One" })).toHaveAttribute("href", "/app/campaigns/c");
    expect(within(needs).getByText("Operator")).toBeInTheDocument();
    expect(within(needs).getByText(/Your application packet is ready for review/)).toBeInTheDocument();
    expect(within(needs).getByText("Needs you", { selector: "span" })).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Applied, none" })).getByText("Nothing here")).toBeInTheDocument();
  });

  it("marks pause, introductions and a pending approval on a later stage", async () => {
    renderWithApi(<Board />, {
      "GET /v1/campaigns": board({
        researching: [card({ id: "a", title: "Paused One", pause_reason: "budget_exhausted", paused_at: "2026-11-23T09:00:00Z" })],
        applied: [card({ id: "b", title: "Waiting One", pending_approvals: 1, from_introduction: true })],
      }),
    });
    const paused = (await screen.findByRole("link", { name: "Paused One" })).closest("article") as HTMLElement;
    expect(within(paused).getByText("Budget reached")).toBeInTheDocument();
    const applied = screen.getByRole("link", { name: "Waiting One" }).closest("article") as HTMLElement;
    expect(within(applied).getByText("Needs you")).toBeInTheDocument();
    expect(within(applied).getByText("From an introduction")).toBeInTheDocument();
  });

  it("shows the same cards as a table in the List view, and names the empty stages", async () => {
    search = "view=list";
    renderWithApi(<Board />, {
      "GET /v1/campaigns": board({ applied: [card({ id: "b", title: "Waiting One", pending_approvals: 1 })], offer: [card({ id: "d", title: "Quiet One", next_step: null })] }),
    });
    const table = await screen.findByRole("table");
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByRole("link", { name: "Waiting One" })).toHaveAttribute("href", "/app/campaigns/b");
    expect(within(rows[0]).getByText("Applied · Needs you")).toBeInTheDocument();
    expect(within(rows[0]).getByText("Researcher: Building a cited company dossier.")).toBeInTheDocument();
    expect(screen.getByText("Nothing in Needs you, Researching, Talking, Interview.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /List/ })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: /Board/ })).toHaveAttribute("href", "/app/campaigns");
  });

  it("turns Show closed on through the address and draws the closed column with its total", async () => {
    const user = userEvent.setup();
    renderWithApi(<Board />, { "GET /v1/campaigns": board({ applied: [card({ id: "b" })] }) });
    const toggle = await screen.findByRole("button", { name: "Show closed" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    await user.click(toggle);
    expect(replace).toHaveBeenCalledWith("/app/campaigns?closed=1", { scroll: false });
  });

  it("asks for closed campaigns when the address says so", async () => {
    search = "closed=1";
    const asked = vi.fn((request: Request) => {
      expect(new URL(request.url).searchParams.get("include_closed")).toBe("true");
      return board({}, { campaigns: [card({ id: "z", title: "Old One", closed_reason: "rejected" })], total: 12 });
    });
    renderWithApi(<Board />, { "GET /v1/campaigns": asked });
    const closed = await screen.findByRole("region", { name: "Closed, 12 campaigns" });
    expect(within(closed).getByText("Rejected")).toBeInTheDocument();
    expect(within(closed).getByText("The 1 most recently closed of 12.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show closed" })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("CampaignsTitle", () => {
  it("counts what needs the person, the open campaigns and their companies, and the recorded applications", async () => {
    renderWithApi(<CampaignsTitle />, {
      "GET /v1/campaigns": board({
        needs_you: [card({ id: "a", company_name: "Chime", pending_approvals: 1 }), card({ id: "b", company_name: "Databricks", pending_approvals: 1 })],
        researching: [card({ id: "c", company_name: "Airbnb" })],
      }),
      "GET /v1/applications": ok([]),
    });
    expect(await screen.findByRole("heading", { level: 1, name: "Your campaigns" })).toBeInTheDocument();
    expect(await screen.findByRole("img", { name: "2 of 3 open campaigns need you" })).toBeInTheDocument();
    expect(screen.getByText("Airbnb, Chime, Databricks")).toBeInTheDocument();
    expect(screen.getByText("Recorded by you when you apply")).toBeInTheDocument();
    const needs = screen.getByText("Needs you", { selector: "dt" }).parentElement as HTMLElement;
    expect(within(needs).getByText("2")).toBeInTheDocument();
    const open = screen.getByText("Open campaigns", { selector: "dt" }).parentElement as HTMLElement;
    expect(within(open).getByText("3")).toBeInTheDocument();
  });
});
