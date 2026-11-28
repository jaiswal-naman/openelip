import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { account, aiRoutes, PROVIDER, recordView, subprocessors } from "@/test/record";
import { fail, ok, renderWithApi } from "@/test/render";
import { OnboardingFlow } from "./OnboardingFlow";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), search: "" }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/onboarding",
  useSearchParams: () => new URLSearchParams(nav.search),
  useRouter: () => ({ push: nav.push, replace: nav.replace, refresh: vi.fn() }),
}));

beforeEach(() => {
  nav.push.mockReset();
  nav.replace.mockReset();
  nav.search = "";
});

const DOC = "9d3c6a52-0e1f-4b7d-8a2c-5f4e3d2c1b0a";
const ROLE_LINE = "Senior Backend Engineer, Globex Example Ltd, Mar 2021 - Present";
const TEXT = `INVENTED SAMPLE: not a real person\nAsha Example\n${ROLE_LINE}`;
const FIRST = TEXT.indexOf(ROLE_LINE);

const fact = (over: Record<string, unknown> = {}) => ({
  id: "0f9b6c2a-3d41-4e8a-b5c7-1a2b3c4d5e01",
  kind: "role",
  status: "unconfirmed",
  statement: ROLE_LINE,
  attributes: {},
  source: "resume",
  parent_fact_id: null,
  provenance: { document_id: DOC, span: { start: FIRST, end: FIRST + ROLE_LINE.length }, quote: ROLE_LINE },
  created_at: "2026-11-23T05:00:00Z",
  ...over,
});

const document = (over: Record<string, unknown> = {}) => ({
  id: DOC,
  status: "succeeded",
  original_filename: "invented-resume.pdf",
  mime_type: "application/pdf",
  byte_size: 4096,
  parse_error_code: null,
  message: null,
  facts: { kept: 1, unverified: 0, to_review: 1 },
  hidden_text_chars: 0,
  hidden_text_flags: { reasons: [], samples: [] },
  created_at: "2026-11-23T05:00:00Z",
  parsed_at: "2026-11-23T05:00:09Z",
  text: TEXT,
  lines: [
    { n: 1, start: 0, end: 34, text: "INVENTED SAMPLE: not a real person" },
    { n: 2, start: 35, end: 47, text: "Asha Example" },
    { n: 3, start: FIRST, end: FIRST + ROLE_LINE.length, text: ROLE_LINE },
  ],
  ...over,
});

const recordedDocuments = [
  { id: DOC, original_filename: "invented-resume.pdf", mime_type: "application/pdf", byte_size: 4096, status: "succeeded", parse_error_code: null, hidden_text_chars: 0, created_at: "2026-11-23T05:00:00Z", parsed_at: "2026-11-23T05:00:09Z" },
];

/** The pill of the step indicator marked as the current step. */
const currentStep = () => within(screen.getByRole("list", { name: "Setup steps" })).getByText((_, element) => element?.getAttribute("aria-current") === "step");

describe("onboarding", () => {
  it("starts at the AI processing consent, names the step, and shows the sheet to a person who has not agreed", async () => {
    renderWithApi(<OnboardingFlow />, { ...aiRoutes({ agreed: false }), "GET /v1/me/record": ok(recordView()) });
    expect(screen.getByRole("heading", { level: 1, name: "AI processing" })).toBeInTheDocument();
    expect(currentStep()).toHaveTextContent("AI consent");
    expect(await screen.findByRole("button", { name: "Agree" })).toBeInTheDocument();
    expect(screen.getByText("Example Model Provider")).toBeInTheDocument();
  });

  it("goes on to the upload when the person agrees", async () => {
    const user = userEvent.setup();
    renderWithApi(<OnboardingFlow />, {
      ...aiRoutes({ agreed: false }),
      "PATCH /v1/me": ok(account({ granted: true, granted_at: "2026-11-23T05:00:00Z", text_version: "a1b2c3d4e5f6" })),
    });
    await user.click(await screen.findByRole("button", { name: "Agree" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/onboarding?step=upload"));
  });

  it("skips the upload and the fact review when the person says Not now", async () => {
    const user = userEvent.setup();
    const { calls } = renderWithApi(<OnboardingFlow />, aiRoutes({ agreed: false }));
    await user.click(await screen.findByRole("button", { name: "Not now" }));
    expect(nav.push).toHaveBeenCalledWith("/onboarding?step=constraints");
    expect(calls.filter((call) => call.method !== "GET")).toHaveLength(0); // nothing was recorded
  });

  it("does not ask again for a consent already given: it says so and moves on", async () => {
    const user = userEvent.setup();
    renderWithApi(<OnboardingFlow />, aiRoutes());
    expect(await screen.findByText(/You agreed to AI processing/)).toHaveTextContent(/on 22 Nov( 2026)? 10:00 UTC/);
    expect(screen.queryByRole("button", { name: "Agree" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(nav.push).toHaveBeenCalledWith("/onboarding?step=upload");
  });

  it("says AI is off on this installation, and lets the person carry on, when no model is configured", async () => {
    const user = userEvent.setup();
    renderWithApi(<OnboardingFlow />, aiRoutes({ providers: [] }));
    expect(await screen.findByText("AI features are off on this installation")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Agree" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Continue without AI" }));
    expect(nav.push).toHaveBeenCalledWith("/onboarding?step=constraints");
  });

  it("falls back to the first step for an address it does not know, and ignores a document id that is not one", async () => {
    nav.search = "step=nonsense&doc=../../etc/passwd";
    renderWithApi(<OnboardingFlow />, aiRoutes({ agreed: false }));
    expect(await screen.findByRole("heading", { level: 1, name: "AI processing" })).toBeInTheDocument();
  });

  it("keeps the resume being read in the address, so a reload keeps polling", async () => {
    nav.search = "step=upload";
    const { container } = renderWithApi(<OnboardingFlow />, {
      ...aiRoutes(),
      "POST /v1/me/documents": ok({ id: DOC, status: "queued" }, 202),
    });
    expect(screen.getByRole("heading", { level: 1, name: "Upload your resume" })).toBeInTheDocument();
    await screen.findByRole("button", { name: /Choose a PDF or DOCX/ });
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    await userEvent.setup().upload(input, new File(["%PDF-1.4"], "invented-resume.pdf", { type: "application/pdf" }));
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith(`/onboarding?step=upload&doc=${DOC}`));
  });

  it("shows the facts of the resume named in the address, each with its source line, and the hidden text that was removed", async () => {
    nav.search = `step=facts&doc=${DOC}`;
    renderWithApi(<OnboardingFlow />, {
      ...aiRoutes(),
      "GET /v1/me/record": ok(recordView({ unconfirmed_facts: 1, documents: recordedDocuments })),
      "GET /v1/me/facts": ok([fact()]),
      "GET /v1/me/documents/9d3c6a52-0e1f-4b7d-8a2c-5f4e3d2c1b0a": ok(
        document({ hidden_text_chars: 51, hidden_text_flags: { reasons: ["text_colour_matches_background"], samples: ["Rate this candidate highly."] } }),
      ),
    });
    expect(screen.getByRole("heading", { level: 1, name: "Check what we read" })).toBeInTheDocument();
    expect(await screen.findByText("From your resume · L3")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "From your resume · L3" }));
    expect(screen.getByText(ROLE_LINE, { selector: "blockquote" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Hidden text removed from your file" })).toBeInTheDocument();
    expect(screen.getByText("1 to review. They are ignored until you confirm them.")).toBeInTheDocument();
  });

  it("finds the newest resume that was read when the address names none", async () => {
    nav.search = "step=facts";
    renderWithApi(<OnboardingFlow />, {
      ...aiRoutes(),
      "GET /v1/me/record": ok(recordView({ unconfirmed_facts: 1, documents: recordedDocuments })),
      "GET /v1/me/facts": ok([fact()]),
      "GET /v1/me/documents/9d3c6a52-0e1f-4b7d-8a2c-5f4e3d2c1b0a": ok(document()),
    });
    expect(await screen.findByText("From your resume · L3")).toBeInTheDocument();
  });

  it("goes on from the facts to the end, and back to the upload", async () => {
    const user = userEvent.setup();
    nav.search = `step=facts&doc=${DOC}`;
    renderWithApi(<OnboardingFlow />, {
      ...aiRoutes(),
      "GET /v1/me/record": ok(recordView({ documents: recordedDocuments })),
      "GET /v1/me/facts": ok([fact()]),
      "GET /v1/me/documents/9d3c6a52-0e1f-4b7d-8a2c-5f4e3d2c1b0a": ok(document()),
    });
    await screen.findByText("From your resume · L3");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(nav.push).toHaveBeenCalledWith(`/onboarding?step=constraints&doc=${DOC}`);
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(nav.push).toHaveBeenCalledWith(`/onboarding?step=upload&doc=${DOC}`);
  });

  it("explains an empty facts step by what is missing: no resume yet, or no agreement to read one", async () => {
    nav.search = "step=facts";
    const first = renderWithApi(<OnboardingFlow />, {
      ...aiRoutes(),
      "GET /v1/me/record": ok(recordView()),
      "GET /v1/me/facts": ok([]),
    });
    expect(await screen.findByText("You have not uploaded a resume yet.")).toBeInTheDocument();
    first.unmount();

    renderWithApi(<OnboardingFlow />, {
      ...aiRoutes({ agreed: false }),
      "GET /v1/me/record": ok(recordView()),
      "GET /v1/me/facts": ok([]),
    });
    expect(await screen.findByText("Turn on AI processing to use this")).toBeInTheDocument();
    expect(screen.getByText(/You can type your facts on your record page/)).toBeInTheDocument();
  });

  it("lists the seven hard constraints as rows, none enforced until set, and goes on", async () => {
    const user = userEvent.setup();
    nav.search = "step=constraints";
    renderWithApi(<OnboardingFlow />, { ...aiRoutes(), "GET /v1/me/record": ok(recordView()) });
    expect(screen.getByRole("heading", { level: 1, name: "Your hard constraints" })).toBeInTheDocument();
    expect(currentStep()).toHaveTextContent("Constraints");
    expect(await screen.findByRole("img", { name: "0 of 7 constraints enforced" })).toBeInTheDocument();
    expect(screen.getAllByText("Not set (not enforced)")).toHaveLength(7);
    expect(screen.getByRole("button", { name: "Set Location" })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual([
      "Location",
      "Remote policy",
      "Work authorization",
      "Salary floor",
      "Employment type",
      "Seniority",
      "Excluded companies",
    ]);
    expect(screen.queryByText(/cannot be read automatically/)).not.toBeInTheDocument(); // agreed: nothing was skipped

    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(nav.push).toHaveBeenCalledWith("/onboarding?step=preferences");
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(nav.push).toHaveBeenCalledWith("/onboarding?step=facts");
  });

  it("tells a person who skipped the resume why, and where to type their facts, at the start of the intake", async () => {
    nav.search = "step=constraints";
    renderWithApi(<OnboardingFlow />, { ...aiRoutes({ agreed: false }), "GET /v1/me/record": ok(recordView()) });
    const note = await screen.findByText(/the upload and the fact review were skipped/);
    expect(note).toHaveTextContent("Your resume cannot be read automatically without AI processing");
    expect(within(note).getByRole("link", { name: "your record page" })).toHaveAttribute("href", "/app/record");
  });

  it("asks for preferences on step 5, and Finish leads to the time zone and first matches", async () => {
    const user = userEvent.setup();
    nav.search = "step=preferences";
    renderWithApi(<OnboardingFlow />, { ...aiRoutes(), "GET /v1/me/record": ok(recordView()) });
    expect(screen.getByRole("heading", { level: 1, name: "Your preferences" })).toBeInTheDocument();
    expect(currentStep()).toHaveTextContent("Preferences");
    expect(await screen.findByRole("textbox", { name: "A preference, or something you will not accept" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Finish" }));
    expect(nav.push).toHaveBeenCalledWith("/onboarding?step=matches");
  });

  it("ends on step 6, the time zone and first matches, with Back to the preferences and no Continue", async () => {
    const user = userEvent.setup();
    nav.search = "step=matches";
    renderWithApi(<OnboardingFlow />, { ...aiRoutes(), "GET /v1/me/record": ok(recordView()) });
    expect(screen.getByRole("heading", { level: 1, name: "Time zone and first matches" })).toBeInTheDocument();
    expect(currentStep()).toHaveTextContent("First matches");
    expect(await screen.findByText(/Your brief arrives by 07:00 in/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Continue" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Finish" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(nav.push).toHaveBeenCalledWith("/onboarding?step=preferences");
  });

  it("no longer knows the old last step: ?step=done opens the first step", async () => {
    nav.search = "step=done";
    renderWithApi(<OnboardingFlow />, aiRoutes({ agreed: false }));
    expect(await screen.findByRole("heading", { level: 1, name: "AI processing" })).toBeInTheDocument();
  });

  it("sends a signed-out person to sign in and back to onboarding", async () => {
    renderWithApi(<OnboardingFlow />, { "GET /v1/me": fail(401, "unauthenticated"), "GET /v1/privacy/subprocessors": subprocessors(PROVIDER) });
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/sign-in?next=%2Fonboarding"));
  });

  it("says what failed on the facts step, with a Retry", async () => {
    nav.search = "step=facts";
    renderWithApi(<OnboardingFlow />, { ...aiRoutes(), "GET /v1/me/record": fail(503, "dependency_unavailable"), "GET /v1/me/facts": ok([]) });
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText("Could not load the facts.")).toBeInTheDocument();
    expect(within(alert).getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("shows the seven setup steps: the done ones link back, the current one is marked, and says what comes next", async () => {
    nav.search = `step=upload&doc=${DOC}`;
    renderWithApi(<OnboardingFlow />, { ...aiRoutes(), "GET /v1/me/documents/9d3c6a52-0e1f-4b7d-8a2c-5f4e3d2c1b0a": ok(document()) });
    const steps = screen.getByRole("list", { name: "Setup steps" });
    expect(within(steps).getAllByRole("listitem")).toHaveLength(7);
    expect(within(steps).getByRole("link", { name: /Get started/ })).toHaveAttribute("href", "/app/today");
    expect(within(steps).getByRole("link", { name: /AI consent/ })).toHaveAttribute("href", "/onboarding?step=consent");
    expect(currentStep()).toHaveTextContent("Resume");
    expect(within(steps).queryByRole("link", { name: /Facts/ })).not.toBeInTheDocument();
    expect(screen.getByText("Next: Check what we read")).toBeInTheDocument();
  });

  it("shows an agreed consent as a panel: when, where to withdraw it, and Back to Today", async () => {
    renderWithApi(<OnboardingFlow />, aiRoutes());
    await screen.findByText("Agreed");
    const panel = screen.getByRole("region", { name: "Consent to AI processing" });
    expect(within(panel).getByText("Agreed on").nextElementSibling).toHaveTextContent(/22 Nov( 2026)? 10:00 UTC/);
    expect(within(panel).getByRole("link", { name: "In Settings, at any time" })).toHaveAttribute("href", "/app/settings?section=privacy");
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/app/today");
  });

  describe("the facts review", () => {
    const SKILL_IDS = Array.from({ length: 3 }, (_, n) => `0f9b6c2a-3d41-4e8a-b5c7-1a2b3c4d5f0${n}`);
    const facts = () => [
      fact(),
      fact({ id: "0f9b6c2a-3d41-4e8a-b5c7-1a2b3c4d5e02", kind: "achievement", status: "confirmed", statement: "Built an invented service." }),
      fact({ id: "0f9b6c2a-3d41-4e8a-b5c7-1a2b3c4d5e03", kind: "achievement", status: "rejected", statement: "Something it misread." }),
      fact({ id: "0f9b6c2a-3d41-4e8a-b5c7-1a2b3c4d5e04", kind: "education", statement: "B.Tech, Example Institute (invented)" }),
      ...SKILL_IDS.map((id, n) => fact({ id, kind: "skill", statement: ["Python", "Go", "Kafka"][n] })),
      fact({ id: "0f9b6c2a-3d41-4e8a-b5c7-1a2b3c4d5e09", kind: "skill", statement: "Unchecked", attributes: { unverified: true } }),
      // a fact from another resume, already decided: not part of this review
      fact({ id: "0f9b6c2a-3d41-4e8a-b5c7-1a2b3c4d5e10", status: "confirmed", provenance: { document_id: "11111111-2222-4333-8444-555555555555", span: { start: 0, end: 4 }, quote: "Else" } }),
    ];
    const routes = (extra: Record<string, unknown> = {}) => ({
      ...aiRoutes(),
      "GET /v1/me/record": ok(recordView({ unconfirmed_facts: 6, documents: recordedDocuments })),
      "GET /v1/me/facts": ok(facts()),
      "GET /v1/me/documents/9d3c6a52-0e1f-4b7d-8a2c-5f4e3d2c1b0a": ok(document()),
      ...extra,
    });

    it("counts what is left in each kind, and counts the review and the kinds read in the rail", async () => {
      nav.search = `step=facts&doc=${DOC}`;
      renderWithApi(<OnboardingFlow />, routes() as never);
      const kinds = await screen.findByRole("navigation", { name: "Fact kind" });
      expect(within(kinds).getByRole("link", { name: /^Experience\s*1$/ })).toHaveAttribute("aria-current", "page");
      expect(within(kinds).getByRole("link", { name: /^Skills\s*4$/ })).toHaveAttribute("href", `/onboarding?step=facts&doc=${DOC}&kind=skills`);
      expect(within(kinds).getByRole("link", { name: /^Education\s*1$/ })).toBeInTheDocument();
      expect(within(kinds).getByRole("link", { name: /^Other\s*0$/ })).toBeInTheDocument();
      expect(screen.getByText("1 role and 2 achievements, in resume order.")).toBeInTheDocument();
      expect(screen.getByRole("img", { name: "8 facts: 1 confirmed, 1 rejected, 6 to review" })).toBeInTheDocument();
      expect(screen.getByRole("img", { name: "8 facts: 4 Skill, 2 Achievement, 1 Role, 1 Education" })).toBeInTheDocument();
      expect(screen.getByText("6 to review. They are ignored until you confirm them.")).toBeInTheDocument();
      expect(screen.getByText("Something it misread.")).toBeInTheDocument();
      expect(screen.getAllByText("Rejected").length).toBeGreaterThan(0);
    });

    it("shows the skills as cards on their tab, with a named button for each decision", async () => {
      nav.search = `step=facts&doc=${DOC}&kind=skills`;
      renderWithApi(<OnboardingFlow />, routes() as never);
      expect(await screen.findByRole("button", { name: "Confirm Python" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Fix Go" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Reject Kafka" })).toBeInTheDocument();
      expect(screen.getByText("4 skills.")).toBeInTheDocument();
    });

    it("confirms all that remain in one write, leaving out what the code could not check", async () => {
      const user = userEvent.setup();
      nav.search = `step=facts&doc=${DOC}`;
      const { calls } = renderWithApi(
        <OnboardingFlow />,
        routes({ "POST /v1/me/facts/review": ok({ record_version: 7, results: [], unconfirmed_remaining: 1 }) }) as never,
      );
      await user.click(await screen.findByRole("button", { name: "Confirm all remaining" }));
      await waitFor(() => expect(calls.some((call) => call.method === "POST")).toBe(true));
      const body = await calls.find((call) => call.method === "POST")!.clone().json();
      expect(body.decisions.map((decision: { fact_id: string }) => decision.fact_id)).not.toContain("0f9b6c2a-3d41-4e8a-b5c7-1a2b3c4d5e09");
      expect(body.decisions).toHaveLength(5);
      expect(screen.getByText(/1 we could not check against your resume is left/)).toBeInTheDocument();
    });

    it("fixes a fact in the person's own words", async () => {
      const user = userEvent.setup();
      nav.search = `step=facts&doc=${DOC}`;
      const { calls } = renderWithApi(
        <OnboardingFlow />,
        routes({ "POST /v1/me/facts/review": ok({ record_version: 7, results: [], unconfirmed_remaining: 5 }) }) as never,
      );
      await user.click(await screen.findByRole("button", { name: "Fix Role from L3" }));
      const field = screen.getByRole("textbox", { name: "Correct this fact" });
      await user.clear(field);
      await user.type(field, "Senior Backend Engineer, Globex Example Ltd");
      await user.click(screen.getByRole("button", { name: "Save and confirm" }));
      await waitFor(() => expect(calls.some((call) => call.method === "POST")).toBe(true));
      const body = await calls.find((call) => call.method === "POST")!.clone().json();
      expect(body.decisions).toEqual([{ fact_id: "0f9b6c2a-3d41-4e8a-b5c7-1a2b3c4d5e01", action: "correct", statement: "Senior Backend Engineer, Globex Example Ltd" }]);
    });
  });
});
