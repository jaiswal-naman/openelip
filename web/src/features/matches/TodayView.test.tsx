import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { account } from "@/test/record";
import { fail, ok, renderWithApi } from "@/test/render";
import { type DecisionView, WHY_NOT_MAX_PAGES } from "./queries";
import { TodayView } from "./TodayView";
import { brief, briefDecision, DECISION_ID, decisionCounts, decisionView, matchView, OTHER_DECISION_ID, todayMatches } from "./testing";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), search: "" }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/app/today",
  useSearchParams: () => new URLSearchParams(nav.search),
  useRouter: () => ({ push: nav.push, replace: nav.replace, refresh: vi.fn() }),
}));

beforeEach(() => {
  nav.push.mockReset();
  nav.replace.mockReset();
  nav.search = "";
  Element.prototype.scrollIntoView = vi.fn();
});

const BRIEF_ID = brief().id;
const withModel = account({}, { capabilities: ["match.evidence.score"] });

/** A signed-in person with a model, a brief and one match, unless a test says otherwise. */
function routes(over: Record<string, Response | ((request: Request) => Response | Promise<Response>)> = {}) {
  return {
    "GET /v1/me": ok(withModel),
    "GET /v1/matches": ok(todayMatches()),
    "GET /v1/briefs": ok([{ id: BRIEF_ID, local_date: "2026-11-23", status: "composed", item_count: 1, delivery: brief().delivery }]),
    [`GET /v1/briefs/${BRIEF_ID}`]: ok(brief()),
    "GET /v1/decisions": ok([decisionView()]),
    "GET /v1/decisions/counts": ok(decisionCounts()),
    "GET /v1/introductions": ok([]), // no introductions unless a test says otherwise (Phase 6)
    "GET /v1/approvals": ok([]), // nothing waiting for approval unless a test says otherwise
    ...over,
  };
}

describe("Today: the decisions", () => {
  it("opens on the decisions waiting, names the day and how many need the person, and says when the brief was emailed", async () => {
    renderWithApi(<TodayView />, routes());
    expect(await screen.findByRole("heading", { level: 1, name: "Today, Mon 23 Nov" })).toBeInTheDocument();
    expect(screen.getByText("1 decision needs you.")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /^Decisions\s*\(1\)$/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: /^Matches\s*\(1\)$/ })).toHaveAttribute("aria-selected", "false");
    expect(screen.getByRole("tab", { name: "Why not" })).toBeInTheDocument();
    expect(screen.getByText(/^Brief emailed/)).toBeInTheDocument();
  });

  it("shows each decision as a card with Open, Save and Dismiss, the open link first", async () => {
    renderWithApi(<TodayView />, routes());
    const card = await screen.findByRole("article", { name: "Demo posting (invented): Quillscript Platform Engineer at Initech Demo" });
    expect(within(card).getByText("Meets 2 of 2 required. 1 preferred item has no evidence.")).toBeInTheDocument();
    const open = within(card).getByRole("link", { name: "Open" });
    expect(open).toHaveAttribute("href", `/app/matches/${DECISION_ID}`);
    expect(within(card).getByRole("button", { name: "Save" })).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Dismiss..." })).toBeInTheDocument();
    const controls = within(card).getAllByRole("link").concat(within(card).getAllByRole("button"));
    expect(controls[0]).toBe(open);
  });

  it("lists what was done since the last brief, counted from the match runs", async () => {
    renderWithApi(<TodayView />, routes());
    const section = await screen.findByRole("region", { name: "What was done since your last brief" });
    expect(section).toHaveTextContent("Checked the index on request: 1 shown, 2 held back, 3 filtered by your constraints");
    expect(section).toHaveTextContent("Counted from your match runs.");
  });

  it("says a match nobody has assessed is not assessed, with no verdict and no save or dismiss", async () => {
    const decision = briefDecision({
      title: "Demo posting (invented): Onsite Support Engineer at Initech Demo",
      why: "Not yet assessed: the search ranked it high, but no model has checked it against your record.",
      is_assessed: false,
      actions: [{ action: "open", method: "GET", path: `/v1/decisions/${DECISION_ID}` }],
    });
    renderWithApi(<TodayView />, routes({ [`GET /v1/briefs/${BRIEF_ID}`]: ok(brief({ decisions: [decision] })) }));
    const card = await screen.findByRole("article", { name: /Onsite Support Engineer/ });
    expect(within(card).getByText("Not yet assessed", { selector: "p" })).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "See why" })).toHaveAttribute("href", `/app/matches/${DECISION_ID}`);
    expect(within(card).queryByRole("button")).not.toBeInTheDocument();
  });

  it("sends the record changes someone suggested to the record page", async () => {
    const proposals = briefDecision({
      kind: "record_proposals",
      title: "2 changes to your record are waiting for your answer",
      why: "Nothing changes in your record until you confirm it.",
      ref: { count: 2 },
      actions: [{ action: "review", method: "GET", path: "/v1/me/events?status=proposed" }],
    });
    renderWithApi(<TodayView />, routes({ [`GET /v1/briefs/${BRIEF_ID}`]: ok(brief({ decisions: [proposals] })) }));
    const card = await screen.findByRole("article", { name: /2 changes to your record/ });
    expect(within(card).getByRole("link", { name: "Review" })).toHaveAttribute("href", "/app/record");
  });

  it("says plainly that nothing needs the person when the brief holds no decision, and opens on the matches", async () => {
    renderWithApi(<TodayView />, routes({ [`GET /v1/briefs/${BRIEF_ID}`]: ok(brief({ decisions: [] })) }));
    expect(await screen.findByRole("tab", { name: /^Matches\s*\(1\)$/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("heading", { level: 1, name: "Today's one match." })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /^Decisions\s*\(0\)$/ })).toBeInTheDocument();
  });

  it("opens another day's matches when Home's link carries ?date=, and keeps the day when the tab changes", async () => {
    const user = userEvent.setup();
    nav.search = "view=matches&date=2026-11-28";
    const { calls } = renderWithApi(<TodayView />, routes({ [`GET /v1/briefs/${BRIEF_ID}`]: ok(brief({ decisions: [] })) }));
    expect(await screen.findByRole("tab", { name: /^Matches\s*\(1\)$/ })).toHaveAttribute("aria-selected", "true");
    expect(calls.some((call) => new URL(call.url).pathname === "/v1/matches" && new URL(call.url).searchParams.get("date") === "2026-11-28")).toBe(true);
    await user.click(screen.getByRole("tab", { name: /^Why not/ }));
    expect(nav.push).toHaveBeenCalledWith("/app/today?view=why-not&date=2026-11-28", { scroll: false });
  });

  it("says the first brief comes tomorrow when none has been made yet", async () => {
    nav.search = "view=decisions";
    renderWithApi(<TodayView />, routes({ "GET /v1/briefs": ok([]) }));
    expect(await screen.findByText(/Your first brief arrives by 07:00 tomorrow/)).toBeInTheDocument();
  });

  it("shows an approval that waits even when no brief has been made yet, and opens on the decisions", async () => {
    const waiting = { id: "ap1", kind: "submit_application", status: "pending", campaign_id: "c1", summary: "Proposed submit application.", requested_at: "2026-11-23T01:00:00Z" };
    renderWithApi(
      <TodayView />,
      routes({
        "GET /v1/briefs": ok([]),
        "GET /v1/approvals": ok([waiting]),
        "GET /v1/campaigns": ok({ columns: [{ stage: "needs_you", total: 1, campaigns: [{ id: "c1", company_name: "Globex Demo", title: "Engineer", pending_approvals: 1 }] }] }),
      }),
    );
    expect(await screen.findByText("1 decision needs you.")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /^Decisions\s*\(1\)$/ })).toHaveAttribute("aria-selected", "true");
    const section = await screen.findByRole("region", { name: "Waiting for your approval" });
    expect(await within(section).findByText("Globex Demo: your application packet is ready for review.")).toBeInTheDocument();
    expect(within(section).getByRole("link", { name: "Review" })).toHaveAttribute("href", "/app/campaigns/c1?tab=packet");
    expect(screen.queryByText(/Your first brief arrives/)).not.toBeInTheDocument();
    expect(screen.queryByText("Nothing needs you today.")).not.toBeInTheDocument();
  });

  it("counts an approval once when the brief and the live list both name it, and adds one only the live list has", async () => {
    const item = { kind: "approval", campaign_id: "c1", text: "Globex Demo: your application packet is ready for review.", link: "/app/campaigns/c1", status: "pending", approval_id: "ap1" };
    const live = (id: string, campaign: string) => ({ id, kind: "send_follow_up", status: "pending", campaign_id: campaign, summary: "", requested_at: "2026-11-23T01:00:00Z" });
    renderWithApi(
      <TodayView />,
      routes({
        [`GET /v1/briefs/${BRIEF_ID}`]: ok(brief({ decisions: [item] as never })),
        "GET /v1/approvals": ok([{ ...live("ap1", "c1"), kind: "submit_application" }, live("ap2", "c2")]),
        "GET /v1/campaigns": ok({ columns: [] }),
      }),
    );
    expect(await screen.findByText("2 decisions need you.")).toBeInTheDocument();
    const section = await screen.findByRole("region", { name: "Waiting for your approval" });
    expect(within(section).getAllByRole("link", { name: "Review" })).toHaveLength(2);
    expect(within(section).getByText("Globex Demo: your application packet is ready for review.")).toBeInTheDocument();
    expect(within(section).getByText("A follow-up is waiting for your approval.")).toBeInTheDocument();
  });

  it("keeps the brief's own approval items when the live list cannot be read", async () => {
    const item = { kind: "approval", campaign_id: "c1", text: "Globex Demo: your application packet is ready for review.", link: "/app/campaigns/c1", status: "pending", approval_id: "ap1" };
    renderWithApi(<TodayView />, routes({ [`GET /v1/briefs/${BRIEF_ID}`]: ok(brief({ decisions: [item] as never })), "GET /v1/approvals": fail(500, "server_error") }));
    expect(await screen.findByText("Globex Demo: your application packet is ready for review.")).toBeInTheDocument();
    expect(screen.getByText("1 decision needs you.")).toBeInTheDocument();
  });

  it("marks the decision an email link opened, and brings it into view", async () => {
    nav.search = `decision=${DECISION_ID}`;
    renderWithApi(<TodayView />, routes());
    const card = await screen.findByRole("article", { name: /Quillscript Platform Engineer/ });
    expect(card).toHaveAttribute("aria-current", "true");
    await waitFor(() => expect(Element.prototype.scrollIntoView).toHaveBeenCalled());
  });

  it("offers to resume a paused brief", async () => {
    renderWithApi(<TodayView />, routes({ "GET /v1/me": ok(account({}, { capabilities: ["match.evidence.score"], brief: { frequency: "paused", weekday: null } })) }));
    const link = await screen.findByRole("link", { name: "Resume brief" });
    expect(link).toHaveAttribute("href", "/app/settings?section=brief");
  });

  it("says what failed, with Retry, when the brief cannot be loaded, and keeps the rest of the page", async () => {
    renderWithApi(<TodayView />, routes({ "GET /v1/briefs": fail(503, "dependency_unavailable") }));
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText("Could not load your brief.")).toBeInTheDocument();
    expect(within(alert).getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Why not" })).toBeInTheDocument();
  });

  it("sends a signed-out person to sign in and back to Today", async () => {
    renderWithApi(<TodayView />, routes({ "GET /v1/me": fail(401, "unauthenticated") }));
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/sign-in?next=%2Fapp%2Ftoday"));
  });
});

describe("Today: the matches", () => {
  beforeEach(() => {
    nav.search = "view=matches";
  });

  it("shows each of today's matches as a card in rank order, with its source, fit ring and the unverified fields as unverified", async () => {
    const second = matchView({
      decision_id: OTHER_DECISION_ID,
      rank_position: 2,
      unverified: ["salary_not_stated"],
      evidence: [
        { ...matchView().evidence[0], verdict: "no_evidence", record_citations: [] },
        matchView().evidence[1],
      ],
      job: { ...matchView().job, id: 502, title: "Demo posting (invented): Data Reliability Engineer", work_arrangements: [], is_remote: null },
    });
    renderWithApi(<TodayView />, routes({ "GET /v1/matches": ok(todayMatches({ matches: [second, matchView()] })) }));
    const cards = await screen.findAllByRole("article");
    expect(cards.map((card) => within(card).getByRole("heading").textContent)).toEqual([
      "Demo posting (invented): Quillscript Platform Engineer",
      "Demo posting (invented): Data Reliability Engineer",
    ]);
    expect(screen.getByRole("heading", { level: 1, name: "Today's two matches." })).toBeInTheDocument();
    expect(within(cards[0]).getByRole("heading", { level: 2 })).toBeInTheDocument();
    expect(within(cards[0]).getByRole("link", { name: "Demo posting (invented): Quillscript Platform Engineer" })).toHaveAttribute("href", `/app/matches/${DECISION_ID}`);
    expect(within(cards[0]).getByRole("link", { name: /^Tailor resume for/ })).toHaveAttribute("href", `/app/matches/${DECISION_ID}/tailor`);
    expect(within(cards[0]).getByRole("link", { name: /^Ask about/ }).getAttribute("href")).toMatch(/^\/app\/agent\?q=/);
    expect(cards[0]).toHaveTextContent("Source: Lever");
    expect(within(cards[0]).getByText("Remote")).toBeInTheDocument();
    expect(within(cards[0]).getByRole("img", { name: "2 of 2 required items met" })).toBeInTheDocument();
    expect(within(cards[0]).queryByText("No evidence")).not.toBeInTheDocument();

    expect(within(cards[1]).getByText("Remote: not stated")).toBeInTheDocument();
    expect(within(cards[1]).getByText("Pay not stated").closest("[title]")).toHaveAttribute("title", "Pay: not stated (unverified)");
    expect(within(cards[1]).getByRole("img", { name: "1 of 2 required items met" })).toBeInTheDocument();
    expect(within(cards[1]).getByText("No evidence").parentElement).toHaveTextContent("3+ years of backend experience");
  });

  it("sorts by fit when asked, keeping the ranking for ties, and keeps the choice in the address", async () => {
    const user = userEvent.setup();
    nav.search = "view=matches";
    const weaker = matchView({
      decision_id: OTHER_DECISION_ID,
      rank_position: 1,
      evidence: [{ ...matchView().evidence[0], verdict: "no_evidence", record_citations: [] }, matchView().evidence[1]],
      job: { ...matchView().job, id: 502, title: "Demo posting (invented): Data Reliability Engineer" },
    });
    renderWithApi(<TodayView />, routes({ "GET /v1/matches": ok(todayMatches({ matches: [weaker, matchView({ rank_position: 2 })] })) }));
    const titles = () => screen.getAllByRole("article").map((card) => within(card).getByRole("heading").textContent);
    await screen.findAllByRole("article");
    expect(titles()[0]).toBe("Demo posting (invented): Data Reliability Engineer");
    await user.click(screen.getByRole("button", { name: "Fit" }));
    expect(titles()[0]).toBe("Demo posting (invented): Quillscript Platform Engineer");
    expect(screen.getByRole("button", { name: "Fit" })).toHaveAttribute("aria-pressed", "true");
    expect(nav.replace).toHaveBeenCalledWith("/app/today?view=matches&sort=fit", { scroll: false });
  });

  it("says where the rest of today's roles went, from the counts the ledger gives", async () => {
    nav.search = "view=matches";
    renderWithApi(<TodayView />, routes());
    const glance = await screen.findByRole("region", { name: "Today at a glance" });
    expect(await within(glance).findByRole("link", { name: /Screened out\s*1/ })).toHaveAttribute("href", "/app/today?view=why-not");
    expect(within(glance).getByRole("link", { name: /Needs you\s*1/ })).toHaveAttribute("href", "/app/today?view=decisions");
    expect(glance).toHaveTextContent("Delivered");
    expect(await screen.findByRole("tab", { name: /^Why\snot\s*\(1\)$/ })).toBeInTheDocument();
  });

  it("takes a dismissal back with Undo dismiss, through undismiss", async () => {
    const user = userEvent.setup();
    nav.search = "view=matches";
    const sent: unknown[] = [];
    renderWithApi(
      <TodayView />,
      routes({
        "GET /v1/matches": ok(todayMatches({ matches: [matchView({ feedback: { is_saved: false, is_dismissed: true } })] })),
        [`POST /v1/matches/${DECISION_ID}/feedback`]: async (request: Request) => {
          sent.push(await request.json());
          return ok({ is_saved: false, is_dismissed: false, proposal_event_id: null }, 201);
        },
      }),
    );
    const card = await screen.findByRole("article");
    expect(within(card).getByText("Dismissed")).toBeInTheDocument();
    await user.click(within(card).getByRole("button", { name: "Undo dismiss" }));
    expect(await within(card).findByRole("link", { name: /^Tailor resume for/ })).toBeInTheDocument();
    expect(sent).toEqual([{ kind: "undismiss" }]);
  });

  it("says what changed in a job shown again (MAT-07)", async () => {
    const changed = matchView({ reason_codes: ["top_ranked", "material_change"], change_note: "Pay range added." });
    renderWithApi(<TodayView />, routes({ "GET /v1/matches": ok(todayMatches({ matches: [changed] })) }));
    const card = await screen.findByRole("article");
    expect(within(card).getByText("Changed since you saw it")).toBeInTheDocument();
    expect(within(card).getByText("Pay range added.")).toBeInTheDocument();
  });

  it("says why there are none, with what the run did, when zero jobs qualify", async () => {
    renderWithApi(<TodayView />, routes({ "GET /v1/matches": ok(todayMatches({ matches: [] })) }));
    expect(await screen.findByText(/Nothing in the current index meets your constraints well enough today/)).toHaveTextContent(
      "Checked the index: 1 shown, 2 held back, 3 filtered by your constraints.",
    );
    expect(screen.getByRole("link", { name: "See what was held back" })).toHaveAttribute("href", "/app/today?view=why-not");
  });

  it("says no run has finished yet when none has", async () => {
    renderWithApi(<TodayView />, routes({ "GET /v1/matches": ok(todayMatches({ matches: [], run: null })) }));
    expect(await screen.findByText(/No match run has finished for this day yet/)).toBeInTheDocument();
  });

  it("says requirement tables need a model key when this server has none, and does not pretend the day was empty", async () => {
    renderWithApi(<TodayView />, routes({ "GET /v1/me": ok(account()), "GET /v1/matches": ok(todayMatches({ matches: [], run: null })) }));
    expect(await screen.findByText(/Requirement tables need a model key/)).toBeInTheDocument();
    expect(screen.queryByText(/Nothing in the current index meets/)).not.toBeInTheDocument();
  });

  it("says what failed, with Retry, when today's matches cannot be loaded", async () => {
    renderWithApi(<TodayView />, routes({ "GET /v1/matches": fail(500, "internal_error") }));
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText("Could not load today's matches.")).toBeInTheDocument();
  });
});

describe("Today: why not", () => {
  beforeEach(() => {
    nav.search = "view=why-not";
  });

  const withheld = (over: Partial<DecisionView> = {}) =>
    decisionView({
      decision_id: "9c3e4f50-6172-4c8d-ae9f-1a2b3c4d5e6f",
      outcome: "withheld",
      reason_codes: ["required_not_met"],
      constraint: null,
      gaps: [
        { requirement: "Owns on-call rotations", importance: "required", verdict: "not_met" },
        { requirement: "Terraform", importance: "required", verdict: "no_evidence" },
      ],
      job: { ...decisionView().job, id: 503, title: "Demo posting (invented): Site Reliability Engineer" },
      ...over,
    });
  const countsOf = (reasons: [DecisionView["reason_codes"][number], "withheld" | "filtered", number][], withheldN: number, filteredN: number) =>
    ok(
      decisionCounts({
        total: withheldN + filteredN,
        outcomes: { shown: 0, introduced: 0, withheld: withheldN, filtered: filteredN },
        reasons: reasons.map(([reason, outcome, count]) => ({ reason, outcome, count })),
      }),
    );

  it("groups what was screened out under every reason that occurs, with the ledger's counts, opening on the first group", async () => {
    const user = userEvent.setup();
    renderWithApi(
      <TodayView />,
      routes({
        "GET /v1/decisions": ok([decisionView(), withheld()]),
        "GET /v1/decisions/counts": countsOf([["hard_constraint", "filtered", 1], ["required_not_met", "withheld", 1]], 1, 1),
      }),
    );
    expect(await screen.findByRole("heading", { level: 1, name: "Why 2 roles didn't make it." })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "2 roles screened out: 1 a required item is not met, 1 filtered by your constraints" })).toBeInTheDocument();

    const unmet = screen.getByRole("button", { name: /A required item is not met/ });
    expect(unmet).toHaveAttribute("aria-pressed", "true");
    const list = screen.getByRole("region", { name: "A required item is not met" });
    expect(list).toHaveTextContent("Not met: Owns on-call rotations");
    expect(list).toHaveTextContent("1no evidence");
    expect(within(list).getByRole("link", { name: /Site Reliability Engineer/ })).toHaveAttribute("href", "/jobs/503");

    await user.click(screen.getByRole("button", { name: /Filtered by your constraints/ }));
    const filtered = screen.getByRole("region", { name: "Filtered by your constraints" });
    expect(filtered).toHaveTextContent("Location: “Only jobs in the United States.”");
    expect(filtered).toHaveTextContent("Your constraints removed 3 roles in the latest run; the ledger keeps the 1 best-ranked.");

    await user.click(screen.getByRole("button", { name: "Show all 2" }));
    const all = screen.getByRole("region", { name: "All screened-out roles" });
    expect(all).toHaveTextContent("2 roles across 2 reasons");
    expect(within(all).getAllByRole("listitem")).toHaveLength(2);
  });

  it("lists a reason the design does not draw, such as a posting that tried to instruct the AI (DECISIONS 5)", async () => {
    const odd = withheld({ reason_codes: ["injection_suspected"], gaps: [] });
    renderWithApi(<TodayView />, routes({ "GET /v1/decisions": ok([odd]), "GET /v1/decisions/counts": countsOf([["injection_suspected", "withheld", 1]], 1, 0) }));
    expect(await screen.findByRole("button", { name: /Withheld: the posting tried to instruct the AI/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("puts a role with two reasons in both groups, and says the groups add up to more than the roles", async () => {
    const user = userEvent.setup();
    const both = withheld({ reason_codes: ["required_not_met", "weak_fit"] });
    renderWithApi(
      <TodayView />,
      routes({ "GET /v1/decisions": ok([both]), "GET /v1/decisions/counts": countsOf([["required_not_met", "withheld", 1], ["weak_fit", "withheld", 1]], 1, 0) }),
    );
    expect(await screen.findByText("A role can carry more than one reason, so the groups add up to more than 1.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Weak fit/ }));
    expect(screen.getByRole("region", { name: "Weak fit" })).toHaveTextContent("Terraform");
  });

  it("pages the list eight roles at a time", async () => {
    const user = userEvent.setup();
    const rows = Array.from({ length: 10 }, (_, i) =>
      withheld({ decision_id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`, reason_codes: ["weak_fit"], job: { ...decisionView().job, id: 600 + i, title: `Demo posting (invented): Weak ${i}` } }),
    );
    renderWithApi(<TodayView />, routes({ "GET /v1/decisions": ok(rows), "GET /v1/decisions/counts": countsOf([["weak_fit", "withheld", 10]], 10, 0) }));
    const list = await screen.findByRole("region", { name: "Weak fit" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(8);
    expect(list).toHaveTextContent("1–8 of 10 roles");
    expect(within(list).getByRole("button", { name: "Page 1" })).toHaveAttribute("aria-current", "page");
    expect(within(list).getByRole("button", { name: "Previous page" })).toBeDisabled();
    await user.click(within(list).getByRole("button", { name: "Next page" }));
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(list).toHaveTextContent("9–10 of 10 roles");
    expect(within(list).getByRole("button", { name: "Page 2" })).toHaveAttribute("aria-current", "page");
  });

  it("counts the loaded rows when the counts cannot be read, instead of hiding the list", async () => {
    renderWithApi(<TodayView />, routes({ "GET /v1/decisions": ok([decisionView(), withheld()]), "GET /v1/decisions/counts": fail(500, "internal_error") }));
    expect(await screen.findByRole("button", { name: /A required item is not met/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show all 2" })).toBeInTheDocument();
  });

  it("says a constraint the person has since removed or replaced is gone, instead of guessing it", async () => {
    const removed = decisionView({ constraint: { id: null, kind: "location", statement: null } });
    renderWithApi(<TodayView />, routes({ "GET /v1/decisions": ok([removed]) }));
    expect(await screen.findByText(/a constraint you have since removed or changed/)).toBeInTheDocument();
  });

  it("says so when nothing was held back, and when no run has finished", async () => {
    const none = { "GET /v1/decisions": ok([]), "GET /v1/decisions/counts": countsOf([], 0, 0) };
    const first = renderWithApi(<TodayView />, routes(none));
    expect(await screen.findByText("Nothing was held back on this day.")).toBeInTheDocument();
    first.unmount();
    renderWithApi(<TodayView />, routes({ ...none, "GET /v1/matches": ok(todayMatches({ matches: [], run: null })) }));
    expect(await screen.findByText("No match run has finished for this day yet.")).toBeInTheDocument();
  });

  it("says what failed, with Retry, when the ledger or the day it belongs to cannot be loaded, instead of loading for ever", async () => {
    const first = renderWithApi(<TodayView />, routes({ "GET /v1/decisions": fail(503, "dependency_unavailable") }));
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText("Could not load what was held back.")).toBeInTheDocument();
    first.unmount();

    renderWithApi(<TodayView />, routes({ "GET /v1/matches": fail(500, "internal_error") }));
    expect(await screen.findByText("Could not load what was held back.")).toBeInTheDocument();
    expect(screen.queryByText("Loading what was held back.")).not.toBeInTheDocument();
  });

  it("asks only for the withheld and filtered decisions of the day shown", async () => {
    const { calls } = renderWithApi(<TodayView />, routes());
    await screen.findByRole("region", { name: "Filtered by your constraints" });
    const request = calls.find((call) => new URL(call.url).pathname === "/v1/decisions")!;
    const query = new URL(request.url).searchParams;
    expect(query.get("outcome")).toBe("withheld,filtered");
    expect(query.get("from")).toBe("2026-11-23");
    expect(query.get("to")).toBe("2026-11-23");
  });

  /** A ledger that hands out `size` rows a time, whatever limit was asked for; the cursor is an offset the page must treat as opaque. */
  const ledgerOf = (all: DecisionView[], size: number) => (request: Request) => {
    const query = new URL(request.url).searchParams;
    const offset = Number(query.get("cursor")?.slice(1) ?? 0);
    const page = all.slice(offset, offset + size);
    return ok(page, 200, { count: page.length, limit: Number(query.get("limit")), next_cursor: offset + size < all.length ? `c${offset + size}` : null });
  };
  const ledgerCalls = (calls: Request[]) => calls.filter((call) => new URL(call.url).pathname === "/v1/decisions");

  it("reads every page of what was held back, so a day with several runs is not undercounted", async () => {
    const held = (id: number) =>
      decisionView({ decision_id: `00000000-0000-4000-8000-${String(id).padStart(12, "0")}`, job: { ...decisionView().job, id, title: `Demo posting (invented): Held ${id}` } });
    const { calls } = renderWithApi(
      <TodayView />,
      routes({ "GET /v1/decisions": ledgerOf([1, 2, 3, 4, 5].map(held), 2), "GET /v1/decisions/counts": countsOf([["hard_constraint", "filtered", 5]], 0, 5) }),
    );

    const group = await screen.findByRole("region", { name: "Filtered by your constraints" });
    expect(await within(group).findAllByRole("listitem")).toHaveLength(5);
    expect(within(group).queryByText(/best-ranked/)).not.toBeInTheDocument(); // nothing is left out, so there is nothing to say about it

    const asked = ledgerCalls(calls).map((call) => new URL(call.url).searchParams);
    expect(asked.map((query) => query.get("cursor"))).toEqual([null, "c2", "c4"]);
    expect(asked.every((query) => query.get("outcome") === "withheld,filtered" && query.get("from") === "2026-11-23" && query.get("to") === "2026-11-23")).toBe(true);
  });

  it("stops after a bounded number of pages, so a ledger that never ends cannot make the page ask for ever", async () => {
    const { calls } = renderWithApi(<TodayView />, routes({ "GET /v1/decisions": () => ok([decisionView()], 200, { next_cursor: "again" }) }));
    await screen.findByRole("region", { name: "Filtered by your constraints" });
    expect(ledgerCalls(calls)).toHaveLength(WHY_NOT_MAX_PAGES);
  });

  it("asks for the ledger only when its tab is the one shown", async () => {
    nav.search = "view=matches";
    const { calls } = renderWithApi(<TodayView />, routes());
    await screen.findByRole("article");
    expect(calls.some((call) => new URL(call.url).pathname === "/v1/decisions")).toBe(false);
  });
});

describe("Today: the tabs are URL state", () => {
  it("writes the chosen tab to the address, so it survives a reload and the back button", async () => {
    const user = userEvent.setup();
    renderWithApi(<TodayView />, routes());
    await user.click(await screen.findByRole("tab", { name: /^Why not/ }));
    expect(nav.push).toHaveBeenCalledWith("/app/today?view=why-not", { scroll: false });
  });

  it.each(["", "nonsense", "DECISIONS", "matches;"])("falls back to the first useful tab for ?view=%j", async (value) => {
    nav.search = `view=${value}`;
    renderWithApi(<TodayView />, routes());
    expect(await screen.findByRole("tab", { name: /^Decisions\s*\(1\)$/ })).toHaveAttribute("aria-selected", "true");
  });
});

describe("Today: introductions (Phase 6)", () => {
  const ASK = "7a1b2c3d-0000-4000-8000-0000000000a1";
  const GONE = "7a1b2c3d-0000-4000-8000-0000000000c3";
  const ask = { id: ASK, status: "asked", asked_at: "2026-11-23T08:00:00Z", expires_at: "2999-11-30T09:00:00Z", responded_at: null, employer_answer: null, employer_answered_at: null, organization_name: "Halden Demo", role_title: "Backend engineer" };
  const detail = { view: "candidate", ...ask, employer_answer_reason: null, organization: { id: "o", name: "Halden Demo", is_synthetic: true }, role: { id: "r", title: "Backend engineer", job_id: 1, country: null, city: null, work_arrangements: [], pay_range: null }, has_employer_signal: false, terms: "t", share_preview: { on_accept: { name: "n", headline: null, evidence: [], facts: [] }, on_employer_yes: { email: "e@example.test" } }, share_preview_hash: "h", consent_text_version: "v" };
  const item = (id: string) => ({ kind: "introduction" as const, introduction_id: id, organization_name: "Halden Demo", role_title: id === ASK ? "Backend engineer" : "Old role", expires_at: "2026-11-30T09:00:00Z" });

  it("counts an open ask as a decision, shows its card once, and lists only brief asks that are no longer open as lines", async () => {
    renderWithApi(
      <TodayView />,
      routes({
        "GET /v1/introductions": ok([ask]),
        [`GET /v1/introductions/${ASK}`]: ok(detail),
        [`GET /v1/briefs/${BRIEF_ID}`]: ok(brief({ decisions: [briefDecision(), item(ASK), item(GONE)] })),
      }),
    );
    expect(await screen.findByRole("article", { name: "Halden Demo asks about Backend engineer" })).toBeInTheDocument();
    expect(await screen.findByText("2 decisions need you.")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /^Decisions\s*\(2\)$/ })).toBeInTheDocument();
    const lines = screen.getByRole("region", { name: "Introductions in this brief" });
    expect(within(lines).getByText(/Old role/)).toBeInTheDocument();
    expect(within(lines).queryByText(/Backend engineer/)).not.toBeInTheDocument();
  });

  it("stays on Decisions after the last open ask is accepted, and lists it there as accepted", async () => {
    const user = userEvent.setup();
    let list: object[] = [ask];
    const signals = { sent: [], received: [], quota: { used: 0, limit: 3, resets_at: "2026-11-30T00:00:00Z" } };
    renderWithApi(
      <TodayView />,
      routes({
        [`GET /v1/briefs/${BRIEF_ID}`]: ok(brief({ decisions: [] })), // the ask is the only thing waiting
        "GET /v1/introductions": () => ok(list),
        [`GET /v1/introductions/${ASK}`]: () => ok(detail),
        "GET /v1/signals": () => ok(signals),
        [`POST /v1/introductions/${ASK}/accept`]: () => {
          list = [{ ...ask, status: "accepted", responded_at: "2026-11-23T09:00:00Z" }];
          return ok({});
        },
      }),
    );
    const card = await screen.findByRole("article", { name: "Halden Demo asks about Backend engineer" });
    expect(screen.getByRole("tab", { name: /^Decisions\s*\(1\)$/ })).toHaveAttribute("aria-selected", "true");
    await user.click(within(card).getByRole("button", { name: "Review and accept" }));
    await user.click(await screen.findByRole("button", { name: "Accept and share" }));

    const accepted = await screen.findByRole("region", { name: "Introductions you accepted" });
    expect(accepted).toHaveTextContent("Halden Demo: Backend engineer");
    expect(screen.getByRole("tab", { name: /^Decisions\s*\(0\)$/ })).toHaveAttribute("aria-selected", "true");
  });

  it("?decision=<introduction id> opens the consent sheet, not a match", async () => {
    nav.search = `decision=${ASK}`;
    renderWithApi(<TodayView />, routes({ "GET /v1/introductions": ok([ask]), [`GET /v1/introductions/${ASK}`]: ok(detail), "GET /v1/signals": ok({ sent: [], received: [], quota: { used: 0, limit: 3, resets_at: "2026-11-30T00:00:00Z" } }) }));
    expect(await screen.findByRole("heading", { name: "Share with Halden Demo for Backend engineer?" })).toBeInTheDocument();
  });
});
