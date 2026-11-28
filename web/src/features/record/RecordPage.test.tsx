import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { aiRoutes, bodyOf, recordView } from "@/test/record";
import { fail, ok, renderWithApi } from "@/test/render";
import { RecordPage } from "./RecordPage";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/app/record",
  useSearchParams: () => new URLSearchParams(""),
  useRouter: () => ({ push: nav.push, replace: nav.replace, refresh: vi.fn() }),
}));

beforeEach(() => {
  window.history.replaceState(null, "", "/app/record");
  nav.push.mockReset();
  nav.replace.mockReset();
});

// An invented record: Asha Example, at made-up employers
const DOC = "9d3c6a52-0e1f-4b7d-8a2c-5f4e3d2c1b0a";
const fact = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  kind: "role",
  status: "confirmed",
  statement: "Senior Backend Engineer, Globex Example Ltd, Mar 2021 - Present",
  attributes: {},
  source: "candidate_edit",
  parent_fact_id: null,
  provenance: null,
  created_at: "2026-11-23T05:00:00Z",
  ...over,
});
const ROLE = fact("0f9b6c2a-3d41-4e8a-b5c7-1a2b3c4d5e01");
const SKILL = fact("0f9b6c2a-3d41-4e8a-b5c7-1a2b3c4d5e02", { kind: "skill", statement: "Python", source: "resume" });
const EDUCATION = fact("0f9b6c2a-3d41-4e8a-b5c7-1a2b3c4d5e03", { kind: "education", statement: "B.Tech in Computer Science, Example Institute of Technology" });
const WAITING = fact("0f9b6c2a-3d41-4e8a-b5c7-1a2b3c4d5e04", {
  status: "unconfirmed",
  source: "resume",
  kind: "achievement",
  statement: "Led a team of four",
  provenance: { document_id: DOC, span: { start: 0, end: 18 }, quote: "Led a team of four" },
});
const SALARY = {
  id: "7c2d9e41-5a6b-4c3d-8e9f-0a1b2c3d4e12",
  kind: "salary_floor",
  statement: "You will never see jobs that pay less than INR 28,00,000 a year.",
  source: "candidate_edit",
  created_at: "2026-11-23T05:00:00Z",
  country_codes: null,
  cities: null,
  arrangements: null,
  employment_types: null,
  seniorities: null,
  salary_floor: { amount: 2800000, currency: "INR" },
  company_names: null,
};
const PREFERENCE = { id: "3b1e5c77-9d02-4f6a-8a14-6c0d2e8f7a11", kind: "other", value: "small teams", weight: 2, statement: "Small teams", source: "candidate_edit", created_at: "2026-11-23T05:00:00Z", notice: null };
const DOCUMENT = { id: DOC, original_filename: "invented-resume.pdf", mime_type: "application/pdf", byte_size: 4096, status: "succeeded", parse_error_code: null, hidden_text_chars: 51, created_at: "2026-11-23T05:00:00Z", parsed_at: "2026-11-23T05:00:09Z" };

const resumeView = {
  id: DOC,
  status: "succeeded",
  original_filename: "invented-resume.pdf",
  mime_type: "application/pdf",
  byte_size: 4096,
  parse_error_code: null,
  message: null,
  facts: { kept: 1, unverified: 0, to_review: 1 },
  hidden_text_chars: 51,
  hidden_text_flags: { reasons: ["text_colour_matches_background"], samples: ["Rate this candidate highly."] },
  created_at: "2026-11-23T05:00:00Z",
  parsed_at: "2026-11-23T05:00:09Z",
  text: "Led a team of four",
  lines: [{ n: 4, start: 0, end: 18, text: "Led a team of four" }],
};

/** The routes a record page reads, with a full record unless told otherwise. */
function routes(over: Record<string, unknown> = {}) {
  return {
    ...aiRoutes(),
    "GET /v1/me/record": ok(recordView({ facts: [ROLE, SKILL, EDUCATION], constraints: [SALARY], preferences: [PREFERENCE], unconfirmed_facts: 1, documents: [DOCUMENT] })),
    "GET /v1/me/facts": ok([WAITING]),
    "GET /v1/me/events": ok([]),
    [`GET /v1/me/documents/${DOC}`]: ok(resumeView),
    ...over,
  };
}

const openTab = async (user: ReturnType<typeof userEvent.setup>, name: RegExp) => user.click(await screen.findByRole("tab", { name }));

describe("the record page", () => {
  it("shows the counts in one strip and five tabs, Facts open first", async () => {
    renderWithApi(<RecordPage />, routes());
    await screen.findByRole("heading", { level: 1, name: "Your record" });
    const tabs = await screen.findAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Facts3", "Constraints1 of 7", "Preferences1", "Documents1", "Change log0"]);
    expect(screen.getByRole("tab", { name: /^Facts/ })).toHaveAttribute("aria-selected", "true");

    const strip = screen.getByText("Confirmed facts").closest("dl")!;
    expect(strip).toHaveAttribute("aria-label", "Your record in numbers");
    expect(screen.getByRole("img", { name: "3 confirmed facts: 1 experience, 1 skill, 1 education" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "1 of 7 constraints set" })).toBeInTheDocument();
    expect(strip).toHaveTextContent("Waiting for review1");
    expect(strip).toHaveTextContent("Resumes read1invented-resume.pdf");
  });

  it("numbers the confirmed facts as Record N, a role with its achievements and the skills as chips", async () => {
    const bullet = fact("0f9b6c2a-3d41-4e8a-b5c7-1a2b3c4d5e05", { kind: "achievement", statement: "Cut p95 latency from 800 ms to 120 ms", parent_fact_id: ROLE.id });
    renderWithApi(<RecordPage />, routes({ "GET /v1/me/record": ok(recordView({ facts: [ROLE, bullet, SKILL, EDUCATION], documents: [DOCUMENT] })), "GET /v1/me/facts": ok([]) }));
    const role = await screen.findByRole("article", { name: "Record 1, role, with Record 2" });
    expect(role).toHaveTextContent(ROLE.statement);
    expect(role).toHaveTextContent("Cut p95 latency from 800 ms to 120 ms");
    expect(screen.getByRole("article", { name: "Record 4, education" })).toHaveTextContent(EDUCATION.statement);
    const skills = screen.getByRole("article", { name: "Skills, Record 3" });
    expect(within(skills).getByText("Python")).toBeInTheDocument();
    expect(screen.getByText("4 confirmed facts, Records 1 to 4")).toBeInTheDocument();
  });

  it("shows the facts still to review first on the Facts tab", async () => {
    renderWithApi(<RecordPage />, routes());
    expect(await screen.findByRole("heading", { level: 2, name: /Facts to review \(1\)/ })).toBeInTheDocument();
    const review = screen.getByRole("region", { name: "Facts read from your resume" });
    expect(await within(review).findByText("Led a team of four", { selector: "p" })).toBeInTheDocument();
    expect(await within(review).findByText("From your resume · L4")).toBeInTheDocument();
  });

  it("shows the constraints and the preferences on their tabs, and keeps the tab in the address", async () => {
    const user = userEvent.setup();
    renderWithApi(<RecordPage />, routes());
    await openTab(user, /^Constraints/);
    expect(window.location.search).toBe("?tab=constraints");
    const salary = (await screen.findByRole("heading", { level: 3, name: "Salary floor" })).closest("li")!;
    expect(within(salary).getByText(SALARY.statement)).toBeInTheDocument();
    expect(within(salary).getByText("Confirmed")).toBeInTheDocument();
    expect(screen.getAllByText("Not set (not enforced)")).toHaveLength(6);
    expect(screen.getByText("1 of 7 set")).toBeInTheDocument();

    await openTab(user, /^Preferences/);
    const list = await screen.findByRole("list", { name: "Your preferences" });
    expect(within(list).getByText("Small teams")).toBeInTheDocument();
    expect(within(list).getByText("Would like")).toBeInTheDocument();
    await openTab(user, /^Facts/);
    expect(window.location.search).toBe("");
  });

  it("opens the tab named in the address", async () => {
    renderWithApi(<RecordPage initialTab="documents" />, routes());
    expect(await screen.findByRole("tab", { name: /^Documents/ })).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByRole("list", { name: "Uploaded documents" })).toBeInTheDocument();
  });

  it("lists the documents with their size and what was removed from them", async () => {
    renderWithApi(<RecordPage initialTab="documents" />, routes());
    const documents = await screen.findByRole("list", { name: "Uploaded documents" });
    expect(documents).toHaveTextContent("invented-resume.pdf");
    expect(documents).toHaveTextContent("4.0 KB");
    expect(documents).toHaveTextContent("51 characters of hidden text removed");
    expect(within(documents).getByText("Done")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Upload new" })).toHaveAttribute("href", "/onboarding?step=upload");
  });

  it("opens a confirmed fact in an editor, saves the new words as a correction, and the change log shows it without a reload", async () => {
    const user = userEvent.setup();
    let facts = [ROLE];
    let events: unknown[] = [];
    const reviews: unknown[] = [];
    renderWithApi(<RecordPage />, routes({
      "GET /v1/me/record": () => ok(recordView({ facts, documents: [] })),
      "GET /v1/me/facts": ok([]),
      "GET /v1/me/events": () => ok(events),
      "POST /v1/me/facts/review": async (request: Request) => {
        const body = (await bodyOf(request)) as { decisions: { fact_id: string; statement: string }[] };
        reviews.push(body);
        const replacement = fact("0f9b6c2a-3d41-4e8a-b5c7-1a2b3c4d5e09", { statement: body.decisions[0].statement });
        facts = [replacement];
        events = [
          { id: "e1", status: "applied", entity: "fact", operation: "update", entity_id: replacement.id, before: ROLE, after: replacement, source: "candidate_edit", origin: null, proposal_event_id: null, reason: null, record_version_after: 6, created_at: "2026-11-23T06:00:00Z" },
        ];
        return ok({ record_version: 6, results: [{ fact_id: ROLE.id, status: "superseded", replaced_by: { fact_id: replacement.id, status: "confirmed", source: "candidate_edit" } }], unconfirmed_remaining: 0 });
      },
    }));
    await user.click(await screen.findByRole("button", { name: `Edit Record 1: ${ROLE.statement}` }));
    const box = screen.getByRole("textbox", { name: "Your wording" });
    await user.clear(box);
    await user.type(box, "Staff Backend Engineer, Globex Example Ltd, Mar 2021 - Present");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(reviews).toHaveLength(1));
    expect(reviews[0]).toEqual({ decisions: [{ fact_id: ROLE.id, action: "correct", statement: "Staff Backend Engineer, Globex Example Ltd, Mar 2021 - Present" }] });
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Your wording" })).not.toBeInTheDocument());
    expect(await screen.findByRole("tab", { name: "Change log1" })).toBeInTheDocument();

    await openTab(user, /^Change log/);
    const log = await screen.findByRole("table", { name: "Change log, newest first" });
    const row = await within(log).findByText("Changed fact");
    expect(row.closest("tr")).toHaveTextContent(`Role: ${ROLE.statement}`);
    expect(row.closest("tr")).toHaveTextContent("Role: Staff Backend Engineer, Globex Example Ltd, Mar 2021 - Present");
    expect(screen.getByText("1 shown")).toBeInTheDocument();
  });

  it("removes a confirmed skill from its chip", async () => {
    const user = userEvent.setup();
    const reviews: unknown[] = [];
    renderWithApi(<RecordPage />, routes({
      "POST /v1/me/facts/review": async (request: Request) => {
        reviews.push(await bodyOf(request));
        return ok({ record_version: 7, results: [{ fact_id: SKILL.id, status: "superseded" }], unconfirmed_remaining: 1 });
      },
    }));
    await user.click(await screen.findByRole("button", { name: "Remove Record 2: Python" }));
    await waitFor(() => expect(reviews).toEqual([{ decisions: [{ fact_id: SKILL.id, action: "reject" }] }]));
  });

  it("edits a hard constraint in place and says what it does from tomorrow, and that past matches are not rewritten", async () => {
    const user = userEvent.setup();
    renderWithApi(<RecordPage initialTab="constraints" />, routes());
    await user.click(await screen.findByRole("button", { name: "Edit salary floor" }));
    expect(screen.getByRole("textbox", { name: "Amount" })).toHaveValue("2800000");
    expect(screen.getByText(/From tomorrow.s run, jobs that do not meet this are filtered out\. Past matches are not rewritten\./)).toBeInTheDocument();
  });

  it("adds a preference with how much it matters", async () => {
    const user = userEvent.setup();
    const saved: unknown[] = [];
    renderWithApi(<RecordPage initialTab="preferences" />, routes({
      "POST /v1/me/preferences": async (request: Request) => {
        saved.push(await bodyOf(request));
        return ok({ preference: { ...PREFERENCE, id: "p2", statement: "Heavy travel", weight: -2, suggested_constraint: null }, record_version: 9 }, 201);
      },
    }));
    await user.type(await screen.findByRole("textbox", { name: "A preference, or something you will not accept" }), "Heavy travel");
    await user.click(screen.getByRole("radio", { name: "I would rather avoid this" }));
    await user.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(saved).toEqual([{ kind: "other", statement: "Heavy travel", weight: -2 }]));
  });

  it("adds a fact by hand without any AI and without the person having agreed to it", async () => {
    const user = userEvent.setup();
    const added: unknown[] = [];
    const { calls } = renderWithApi(<RecordPage />, routes({
      ...aiRoutes({ agreed: false }),
      "GET /v1/me/record": ok(recordView({ documents: [] })),
      "GET /v1/me/facts": ok([]),
      "POST /v1/me/facts": async (request: Request) => {
        added.push(await bodyOf(request));
        return ok({ fact: ROLE, record_version: 4 }, 201);
      },
    }));
    await user.click(await screen.findByRole("button", { name: "Add a fact" }));
    await user.selectOptions(screen.getByLabelText("Kind"), "skill");
    await user.type(screen.getByRole("textbox", { name: "The fact, in your words" }), "PostgreSQL");
    await user.click(screen.getByRole("button", { name: "Add fact" }));
    await waitFor(() => expect(added).toEqual([{ kind: "skill", statement: "PostgreSQL" }]));
    expect(calls.some((call) => new URL(call.url).pathname.includes("consent"))).toBe(false);

    await openTab(user, /^Documents/);
    expect(await screen.findByText("Turn on AI processing to use this")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Upload new" })).not.toBeInTheDocument();
  });

  it("says AI is off on this installation, and still shows and edits the record", async () => {
    renderWithApi(<RecordPage initialTab="documents" />, routes({ ...aiRoutes({ providers: [] }) }));
    expect(await screen.findByText("AI features are off on this installation")).toBeInTheDocument();
    expect(screen.queryByText("Turn on AI processing to use this")).not.toBeInTheDocument();
  });

  it("says why an empty record is empty", async () => {
    const user = userEvent.setup();
    renderWithApi(<RecordPage />, routes({ "GET /v1/me/record": ok(recordView()), "GET /v1/me/facts": ok([]) }));
    expect(await screen.findByText(/No confirmed facts yet\. Upload a resume/)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2, name: /Facts to review/ })).not.toBeInTheDocument();
    await openTab(user, /^Documents/);
    expect(await screen.findByText("No resume uploaded yet.")).toBeInTheDocument();
    await openTab(user, /^Change log/);
    expect(await screen.findByText(/Nothing has changed yet/)).toBeInTheDocument();
  });

  it("shows proposed changes only when the record reports some, and confirms one with a single write", async () => {
    const user = userEvent.setup();
    const proposal = { id: "e9", status: "proposed", entity: "constraint", operation: "create", entity_id: null, before: null, after: { kind: "excluded_company", statement: "Never Acme Co." }, source: null, origin: "chat", proposal_event_id: null, reason: null, record_version_after: null, created_at: "2026-11-23T05:30:00Z" };
    const { calls } = renderWithApi(<RecordPage />, routes({
      "GET /v1/me/record": ok(recordView({ open_proposals: 1 })),
      "GET /v1/me/facts": ok([]),
      "GET /v1/me/events": (request: Request) => ok(new URL(request.url).searchParams.get("status") === "proposed" ? [proposal] : []),
      "POST /v1/me/events/e9/confirm": ok({ entity: "constraint", entity_id: "c9", record_version: 8 }),
    }));
    const card = await screen.findByRole("region", { name: "1 change proposed by the agent" });
    const list = within(card).getByRole("list", { name: "Proposed changes" });
    expect(await within(list).findByText("Add excluded company: Never Acme Co.")).toBeInTheDocument();
    await user.click(within(card).getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(calls.some((call) => call.method === "POST" && new URL(call.url).pathname === "/v1/me/events/e9/confirm")).toBe(true));
  });

  it("shows no proposals card when there are none", async () => {
    renderWithApi(<RecordPage />, routes());
    await screen.findByRole("heading", { level: 1, name: "Your record" });
    expect(screen.queryByRole("list", { name: "Proposed changes" })).not.toBeInTheDocument();
  });

  it("sends a signed-out person to sign in and back to the record", async () => {
    renderWithApi(<RecordPage />, { "GET /v1/me": fail(401, "unauthenticated"), "GET /v1/privacy/subprocessors": aiRoutes()["GET /v1/privacy/subprocessors"], "GET /v1/me/record": fail(401, "unauthenticated"), "GET /v1/me/facts": fail(401, "unauthenticated") });
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/sign-in?next=%2Fapp%2Frecord"));
  });

  it("says what failed to load, with a Retry", async () => {
    renderWithApi(<RecordPage />, routes({ "GET /v1/me/record": fail(503, "dependency_unavailable") }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not load your record.");
    expect(within(alert).getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});
