import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ok, renderWithApi } from "@/test/render";
import { detail } from "../testing";
import { CrewTab } from "./CrewTab";
import { DOSSIER_PAGE, DossierTab } from "./DossierTab";
import { FollowUpsTab } from "./FollowUpsTab";
import { TIMELINE_PAGE, TimelineTab } from "./TimelineTab";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/app/campaigns/c1",
  useSearchParams: () => new URLSearchParams(),
}));

const row = (
  id: number,
  role: string,
  summary: string,
  over: Record<string, unknown> = {},
) => ({
  id,
  run_id: "r",
  seq: id,
  created_at: `2026-11-23T09:${String(id).padStart(2, "0")}:00Z`,
  agent_role: role,
  kind: "state_change",
  action_type: null,
  status: "recorded",
  summary,
  outcome_code: null,
  cost_usd: "0.000000",
  evidence_count: 0,
  checks: [],
  approval: null,
  decided_at: null,
  executed_at: null,
  ...over,
});

describe("Timeline tab", () => {
  it("counts steps and agents, filters by agent with counts, and links each step to the recorder", async () => {
    const user = userEvent.setup();
    const rows = [
      row(1, "researcher", "Planned and read the company's pages."),
      row(2, "writer", "Drafted the packet answers and note."),
      row(3, "guardian", "Stage moved from researching to needs you."),
    ];
    renderWithApi(<TimelineTab campaignId="c1" />, {
      "GET /v1/control/recorder": ok(rows),
    } as never);
    expect(await screen.findByText(/3 steps by 3 agents/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Flight recorder/ }),
    ).toHaveAttribute("href", "/control/recorder?campaign_id=c1");
    const filters = screen.getByRole("group", { name: "Filter by agent" });
    expect(
      within(filters).getByRole("button", { name: "All, 3 steps" }),
    ).toHaveAttribute("aria-pressed", "true");
    await user.click(
      within(filters).getByRole("button", { name: "Writer, 1 step" }),
    );
    const list = screen.getByRole("list", { name: "Timeline, newest first" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
    expect(list).toHaveTextContent("Drafted the packet answers and note.");
    expect(
      within(list).getByRole("link", {
        name: /Open this step in the recorder/,
      }),
    ).toHaveAttribute("href", "/control/recorder?campaign_id=c1&step=2");
  });

  it("shows a page of steps, then more on request", async () => {
    const user = userEvent.setup();
    const rows = Array.from({ length: TIMELINE_PAGE + 3 }, (_, index) =>
      row(index + 1, index % 2 ? "writer" : "researcher", `Step ${index + 1}`),
    );
    renderWithApi(<TimelineTab campaignId="c1" />, {
      "GET /v1/control/recorder": ok(rows),
    } as never);
    const list = await screen.findByRole("list", {
      name: "Timeline, newest first",
    });
    expect(within(list).getAllByRole("listitem")).toHaveLength(TIMELINE_PAGE);
    await user.click(screen.getByRole("button", { name: "Show 3 more of 3" }));
    expect(within(list).getAllByRole("listitem")).toHaveLength(
      TIMELINE_PAGE + 3,
    );
  });

  it("says so when nothing has happened", async () => {
    renderWithApi(<TimelineTab campaignId="c1" />, {
      "GET /v1/control/recorder": ok([]),
    } as never);
    expect(
      await screen.findByText(/Nothing has happened yet/),
    ).toBeInTheDocument();
  });
});

const claim = (
  text: string,
  topic: string,
  url = "https://careers.globex.example/about",
) => ({
  text,
  topic,
  sources: [{ url, quote: text, retrieved_at: "2026-11-23T09:00:00Z" }],
});
const dossier = (claims: unknown[], missing: string[] = []) =>
  ({
    id: "d",
    version: 1,
    incomplete: false,
    claims,
    missing_topics: missing,
  }) as never;

describe("Dossier tab", () => {
  it("filters claims by topic, keeps each claim's number, and lists the topics not found", async () => {
    const user = userEvent.setup();
    renderWithApi(
      <DossierTab
        dossier={dossier(
          [
            claim("We build ledgers.", "product"),
            claim("We value care.", "values"),
            claim("We value speed.", "values"),
          ],
          ["size", "funding"],
        )}
      />,
    );
    const topics = screen.getByRole("group", {
      name: /Cited claims per topic: Product 1, Values 2/,
    });
    await user.click(
      within(topics).getByRole("button", { name: /^Values\s*2\s*claims$/ }),
    );
    const cards = screen.getByRole("list", { name: "Dossier claims" });
    expect(within(cards).getAllByRole("listitem")).toHaveLength(2);
    expect(
      within(cards).getByRole("link", {
        name: /Source 3: open the source page/,
      }),
    ).toHaveAttribute("href", "https://careers.globex.example/about");
    expect(
      screen.getByText("Not found on the company's pages: Size, Funding."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("careers.globex.example", {
        selector: "span[class*=strong]",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Cited claims")).toBeInTheDocument();
  });

  it("shows the quote word for word with where and when it was fetched", async () => {
    const user = userEvent.setup();
    renderWithApi(
      <DossierTab dossier={dossier([claim("We build ledgers.", "product")])} />,
    );
    await user.click(screen.getByText("Quote"));
    expect(screen.getByText("“We build ledgers.”")).toBeVisible();
  });

  it("shows a page of claims, then more on request", async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: DOSSIER_PAGE + 2 }, (_, index) =>
      claim(`Claim ${index + 1}.`, "news"),
    );
    renderWithApi(<DossierTab dossier={dossier(many)} />);
    const cards = screen.getByRole("list", { name: "Dossier claims" });
    expect(within(cards).getAllByRole("listitem")).toHaveLength(DOSSIER_PAGE);
    await user.click(screen.getByRole("button", { name: "Show 2 more of 2" }));
    expect(within(cards).getAllByRole("listitem")).toHaveLength(
      DOSSIER_PAGE + 2,
    );
  });

  it("says the Researcher has not finished when there is no dossier", () => {
    renderWithApi(<DossierTab dossier={null} />);
    expect(
      screen.getByText("The Researcher has not finished the dossier yet."),
    ).toBeInTheDocument();
  });
});

const step = (
  step_key: string,
  agent_role: string,
  status: string,
  text: string,
  over: Record<string, unknown> = {},
) => ({
  step_key,
  agent_role,
  status,
  text,
  due_at: null,
  error_code: null,
  todo: null,
  ...over,
});

describe("Crew tab", () => {
  const steps = [
    step("research", "researcher", "done", "Company dossier ready."),
    step("fit", "analyst", "done", "Fit with the job's requirements assessed."),
    step("packet_draft", "writer", "done", "Application packet drafted."),
    step(
      "packet",
      "operator",
      "waiting",
      "Your application packet is ready for review.",
      { due_at: "2026-11-23T15:06:00Z" },
    ),
  ] as never;

  it("draws one progress cell per step with the counts, and links each step to where its work is", () => {
    renderWithApi(<CrewTab steps={steps} jobId={42} />);
    expect(
      screen.getByRole("img", { name: "3 of 4 steps done, 1 waiting" }),
    ).toBeInTheDocument();
    expect(screen.getByText("1 waiting")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Open the dossier/ }),
    ).toHaveAttribute("href", "?tab=dossier");
    expect(
      screen.getByRole("link", { name: /See the job's requirements/ }),
    ).toHaveAttribute("href", "/jobs/42");
    expect(
      screen.getAllByRole("link", { name: /Read the packet/ })[0],
    ).toHaveAttribute("href", "?tab=packet");
    expect(
      screen.getByText(
        "Reads the company's own pages and keeps only quotes found there word for word.",
      ),
    ).toBeInTheDocument();
  });

  it("puts the review button on the waiting card when an approval waits", async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    renderWithApi(
      <CrewTab
        steps={steps}
        waiting={{
          text: "Waiting for you: Submit application",
          action: "Open Packet",
          onOpen,
        }}
      />,
    );
    const cards = within(
      screen.getByRole("list", { name: "Crew steps" }),
    ).getAllByRole("listitem");
    await user.click(
      within(cards[3]).getByRole("button", { name: "Review packet" }),
    );
    expect(onOpen).toHaveBeenCalledOnce();
    expect(
      screen.queryByText("Waiting for you: Submit application"),
    ).not.toBeInTheDocument();
  });

  it("keeps the footer strip when no card waits on the person", () => {
    const quiet = [
      step("follow_up:1", "chaser", "waiting", "Next follow-up on 30 Nov", {
        due_at: "2026-11-30T09:00:00Z",
      }),
    ] as never;
    renderWithApi(
      <CrewTab
        steps={quiet}
        waiting={{
          text: "Waiting for you: Submit application",
          action: "Open Packet",
          onOpen: vi.fn(),
        }}
      />,
    );
    expect(
      screen.getByText("Waiting for you: Submit application"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Open Packet" }),
    ).toBeInTheDocument();
  });
});

describe("Follow-ups tab", () => {
  it("shows how a follow-up runs, with the quiet days, the approval step and the person's own undo window", async () => {
    const user = userEvent.setup();
    renderWithApi(
      <FollowUpsTab
        campaign={detail({ follow_up_after_days: 5 })}
        offsetMs={0}
        onApproved={() => {}}
      />,
      {
        "GET /v1/autonomy": ok({
          version: "v1",
          actions: {},
          profile_sharing: "off",
          undo_window_minutes: 10,
          campaign_budget_default_usd: "0.75",
        }),
      } as never,
    );
    const flow = screen.getByRole("list", { name: "How a follow-up runs" });
    expect(
      within(flow).getByRole("img", {
        name: "5 quiet days before a follow-up",
      }),
    ).toBeInTheDocument();
    expect(within(flow).getByText("You approve it")).toBeInTheDocument();
    expect(
      within(flow).getByText(/Nothing is sent without your approval/),
    ).toBeInTheDocument();
    expect(
      await within(flow).findByText("10 minutes to undo"),
    ).toBeInTheDocument();
    const days = screen.getByLabelText("Quiet days before a follow-up");
    await user.clear(days);
    await user.type(days, "3");
    expect(within(flow).getByText("3 quiet days")).toBeInTheDocument();
    expect(
      screen.getByText(
        /Add the hiring contact's address and the agents will draft a follow-up/,
      ),
    ).toBeInTheDocument();
  });

  it("names the undo window without a number when the setting cannot load", () => {
    renderWithApi(
      <FollowUpsTab campaign={detail()} offsetMs={0} onApproved={() => {}} />,
      { "GET /v1/autonomy": ok({}, 500) } as never,
    );
    expect(screen.getByText("An undo window")).toBeInTheDocument();
  });
});
