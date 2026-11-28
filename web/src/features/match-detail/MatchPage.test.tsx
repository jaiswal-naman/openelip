import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DECISION_ID, DOCUMENT_ID, evidence, matchData, POSTING, resumeDocument, spanIn } from "@/features/matches/testing";
import { fail, ok, renderWithApi } from "@/test/render";
import { MatchPage } from "./MatchPage";
import { fitLabel, fitLine, requiredFit } from "./model";

const nav = vi.hoisted(() => ({ search: "" }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(nav.search),
  usePathname: () => `/app/matches/${DECISION_ID}`,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

beforeEach(() => {
  nav.search = "";
  Element.prototype.scrollIntoView = vi.fn();
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  window.history.replaceState(null, "", `/app/matches/${DECISION_ID}`);
});

const FEEDBACK_ROUTE = `POST /v1/matches/${DECISION_ID}/feedback`;
const DOCUMENT_ROUTE = `GET /v1/me/documents/${DOCUMENT_ID}`;

/** Three required items (met, partly met, no evidence) and one preferred: enough to draw every part of the overview. */
function mixed() {
  const [first, second, third, fourth] = evidence();
  return [
    first,
    { ...second, verdict: "partly_met" as const },
    { ...third, requirement: { ...third.requirement, importance: "required" as const } },
    fourth,
  ];
}

describe("the match page header", () => {
  it("shows the job, the company, the summary, and the actions", () => {
    renderWithApi(<MatchPage match={matchData()} />);
    expect(screen.getByRole("heading", { level: 1, name: "Demo posting (invented): Quillscript Platform Engineer" })).toBeInTheDocument();
    expect(screen.getByText("Initech Demo", { selector: "b" })).toBeInTheDocument();
    expect(screen.getByText("Remote, United States")).toBeInTheDocument();
    expect(screen.getByText("Meets 2 of 2 required. 1 preferred item has no evidence.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Tailor resume" })).toHaveAttribute("href", `/app/matches/${DECISION_ID}/tailor`);
    expect(screen.getByRole("link", { name: /View posting for Demo posting/ })).toHaveAttribute("href", "https://apply.initech-demo.invalid/1");
    expect(screen.getByRole("button", { name: "Start campaign" })).toBeInTheDocument();
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getByRole("link", { name: "Matches" })).toHaveAttribute("href", "/app/today?view=matches");
  });

  it("offers no campaign and no posting link for a closed job, and says it closed", () => {
    renderWithApi(<MatchPage match={matchData({ job: { ...matchData().job, status: "closed" } })} />);
    expect(screen.queryByRole("button", { name: "Start campaign" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /View posting/ })).not.toBeInTheDocument();
    expect(screen.getByText("This job has closed. It is kept here for your records.")).toBeInTheDocument();
  });

  it("saves at once and says Saved, pressed", async () => {
    const user = userEvent.setup();
    renderWithApi(<MatchPage match={matchData()} />, { [FEEDBACK_ROUTE]: ok({ is_saved: true, is_dismissed: false, proposal_event_id: null }, 201) });
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("button", { name: "Saved" })).toHaveAttribute("aria-pressed", "true");
  });

  it("puts the save back and says so when the server refuses it", async () => {
    const user = userEvent.setup();
    renderWithApi(<MatchPage match={matchData()} />, { [FEEDBACK_ROUTE]: () => fail(500, "internal") });
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Your choice was not saved.");
    expect(screen.getByRole("button", { name: "Save" })).toHaveAttribute("aria-pressed", "false");
  });

  it("shows a dismissed match as dismissed with Undo, which takes it back with undismiss", async () => {
    const user = userEvent.setup();
    const sent = vi.fn(async (request: Request) => {
      expect(await request.json()).toEqual({ kind: "undismiss" });
      return ok({ is_saved: false, is_dismissed: false, proposal_event_id: null }, 201);
    });
    renderWithApi(<MatchPage match={matchData({ feedback: { is_saved: false, is_dismissed: true } })} />, { [FEEDBACK_ROUTE]: sent });
    expect(screen.getByText("Dismissed from today")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(sent).toHaveBeenCalled());
    expect(await screen.findByRole("button", { name: "Dismiss..." })).toBeInTheDocument();
  });
});

describe("the tabs", () => {
  it("opens on Overview with a count on each tab that has one", () => {
    renderWithApi(<MatchPage match={matchData()} />);
    const tabs = screen.getAllByRole("tab").map((tab) => tab.textContent);
    expect(tabs).toEqual(["Overview2/2", "Evidence4", "Job text", "Constraints1/2"]);
    expect(screen.getByRole("tab", { name: /Overview/ })).toHaveAttribute("aria-selected", "true");
  });

  it("opens the tab and requirement the address names, and writes a new one to the address", async () => {
    const user = userEvent.setup();
    nav.search = "tab=evidence&req=14";
    renderWithApi(<MatchPage match={matchData()} />);
    expect(screen.getByRole("tab", { name: /Evidence/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("button", { name: /lead a small team/ })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("tab", { name: /Constraints/ }));
    expect(window.location.search).toBe("?tab=constraints");
  });
});

describe("Overview", () => {
  it("draws one meter segment per required item, with the counts in words", () => {
    renderWithApi(<MatchPage match={matchData({ evidence: mixed() })} />);
    const meter = screen.getByRole("group", { name: "1 of 3 required items met, 1 partly met, 1 with no evidence" });
    expect(within(meter).getAllByRole("button")).toHaveLength(3);
    expect(screen.getByText("of 3 met · 1 partly met · 1 with no evidence")).toBeInTheDocument();
  });

  it("lists the required items not fully met and opens one on Evidence", async () => {
    const user = userEvent.setup();
    renderWithApi(<MatchPage match={matchData({ evidence: mixed() })} />);
    const panel = screen.getByRole("region", { name: /Not fully met/ });
    const rows = within(panel).getAllByRole("button").filter((button) => button.textContent?.startsWith("0"));
    expect(rows.map((row) => row.textContent)).toEqual(["02shipped services in QuillscriptPartly met", "03Kubernetes in productionNo evidence"]);
    await user.click(rows[1]);
    expect(screen.getByRole("tab", { name: /Evidence/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("button", { name: /^03Kubernetes in production/ })).toHaveAttribute("aria-pressed", "true");
    expect(window.location.search).toBe("?tab=evidence&req=13");
  });

  it("shows the posting's facts as the posting states them", () => {
    renderWithApi(<MatchPage match={matchData()} />);
    const facts = screen.getByRole("region", { name: /Posting facts/ });
    expect(within(facts).getByText("Remote", { selector: "dt" })).toBeInTheDocument();
    expect(within(facts).getByText("Not stated in the posting")).toBeInTheDocument();
    expect(within(facts).getByText("Lever")).toBeInTheDocument();
    expect(within(facts).getByText("Verified open")).toBeInTheDocument();
  });

  it("says when the posting marks nothing as required instead of drawing an empty meter", () => {
    renderWithApi(<MatchPage match={matchData({ evidence: evidence().filter((item) => item.requirement.importance === "preferred") })} />);
    expect(screen.getByText(/The posting marks no item as required/)).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /required items met/ })).not.toBeInTheDocument();
  });
});

describe("Evidence", () => {
  it("filters by verdict, offering only the verdicts that occur", async () => {
    const user = userEvent.setup();
    nav.search = "tab=evidence";
    renderWithApi(<MatchPage match={matchData()} />);
    const filters = screen.getByRole("group", { name: "Filter by verdict" });
    expect(within(filters).getAllByRole("button").map((button) => button.textContent)).toEqual(["All 4", "Met 2", "Partly met 1", "No evidence 1"]);
    await user.click(within(filters).getByRole("button", { name: /No evidence/ }));
    const list = screen.getByRole("list", { name: "Requirements" });
    expect(within(list).getAllByRole("button")).toHaveLength(1);
  });

  it("shows the record's words for the selected requirement and steps with Next and Previous", async () => {
    const user = userEvent.setup();
    nav.search = "tab=evidence&req=11";
    renderWithApi(<MatchPage match={matchData()} />);
    expect(screen.getByText("“Backend engineer at Initech Demo, 2019 to 2024.”")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next requirement" }));
    expect(screen.getByText("“Built Quillscript services on PostgreSQL.”")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Previous requirement" }));
    await user.click(screen.getByRole("button", { name: "Previous requirement" }));
    expect(screen.getByText("“Led a team of three engineers.”")).toBeInTheDocument();
  });
});

describe("Job text", () => {
  it("marks the selected requirement's sentence in the posting and names the resume line", async () => {
    nav.search = "tab=job&req=12";
    const { container } = renderWithApi(<MatchPage match={matchData()} />, { [DOCUMENT_ROUTE]: ok(resumeDocument()) });
    const marks = [...container.querySelectorAll("mark")].map((mark) => mark.textContent);
    expect(marks).toEqual(["shipped services in Quillscript"]);
    expect(await screen.findByText("Your resume states it on line 3.")).toBeInTheDocument();
  });

  it("marks nothing and says so when the posting changed since", () => {
    nav.search = "tab=job&req=11";
    const items = evidence();
    items[0] = { ...items[0], requirement: { ...items[0].requirement, job_citation: { span: spanIn(POSTING, "Preferred"), quote: "3+ years of backend experience" } } };
    const { container } = renderWithApi(<MatchPage match={matchData({ evidence: items })} />, { [DOCUMENT_ROUTE]: ok(resumeDocument()) });
    expect(container.querySelectorAll("mark")).toHaveLength(0);
    expect(screen.getByText(/This posting has changed since/)).toBeInTheDocument();
  });
});

describe("Constraints", () => {
  it("checks each constraint against the posting and counts the verified ones", () => {
    nav.search = "tab=constraints";
    renderWithApi(<MatchPage match={matchData()} />);
    expect(screen.getByRole("img", { name: "Constraints verified: 1 of 2" })).toBeInTheDocument();
    expect(screen.getByText("Satisfied")).toBeInTheDocument();
    expect(screen.getByText("Not stated (unverified)")).toBeInTheDocument();
    expect(screen.getByText(/so this constraint stays unverified/)).toBeInTheDocument();
  });

  it("says when no hard constraint is set", () => {
    nav.search = "tab=constraints";
    renderWithApi(<MatchPage match={matchData({ constraint_checks: [] })} />);
    expect(screen.getByText(/You have not set a hard constraint/)).toBeInTheDocument();
  });
});

describe("the fit counts", () => {
  it("count required items only and name every part that is not zero", () => {
    const fit = requiredFit(mixed());
    expect(fit).toEqual({ total: 3, met: 1, partly: 1, notMet: 0, noEvidence: 1 });
    expect(fitLine(fit)).toBe("of 3 met · 1 partly met · 1 with no evidence");
    expect(fitLabel({ total: 2, met: 2, partly: 0, notMet: 0, noEvidence: 0 })).toBe("2 of 2 required items met");
  });
});
