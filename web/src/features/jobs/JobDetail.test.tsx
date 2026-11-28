import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { JobDetail } from "./JobDetail";
import { jobDetail, requirementIn } from "./testing";
import type { JobDetail as JobDetailData } from "./types";

// The real useSearchParams reads the address; so does this one. The page writes the address with history.replaceState,
// which jsdom implements, so the whole path from the address to the highlight and back is exercised.
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(window.location.search) }));

const scrollIntoView = vi.fn();

beforeEach(() => {
  window.history.replaceState(null, "", "/jobs/7");
  scrollIntoView.mockReset();
  Element.prototype.scrollIntoView = scrollIntoView;
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: false, media: query }));
});

// Invented posting. It starts with an emoji, so every span below begins after a character that is two UTF-16 units wide.
const DESCRIPTION = "😀 Example Co builds tools.\nYou need 5 years of Python.\nExperience with Kubernetes is a plus.\nKnowing Go is a plus.";

function withRequirements(overrides: Partial<JobDetailData> = {}): JobDetailData {
  return jobDetail({
    description: DESCRIPTION,
    content_version: 2,
    requirements_version: 2,
    requirements: [
      requirementIn(DESCRIPTION, "5 years of Python", { ordinal: 1, importance: "required" }),
      requirementIn(DESCRIPTION, "Experience with Kubernetes", { ordinal: 2, importance: "preferred" }),
      requirementIn(DESCRIPTION, "Knowing Go", { ordinal: 3, importance: "preferred" }),
    ],
    ...overrides,
  });
}

const marked = () => [...document.querySelectorAll("mark")].map((mark) => mark.textContent);
const item = (name: RegExp) => screen.getByRole("button", { name });
const openTab = (name: RegExp) => userEvent.setup().click(screen.getByRole("tab", { name }));
/** "Pay" → the value of that fact on the Facts tab. */
const fact = (label: string) => within(screen.getByRole("tabpanel")).getByText(label).closest("div")!.querySelector("dd")!;

describe("the header", () => {
  it("shows the title as the page's heading, with the company, the place, a way back and where it sits", () => {
    render(<JobDetail job={jobDetail({ title: "Platform Engineer", company_name: "Example Co", location_raw: "Pune, India" })} />);
    expect(screen.getByRole("heading", { level: 1, name: "Platform Engineer" })).toBeInTheDocument();
    expect(screen.getByText("Example Co", { selector: "b" })).toBeInTheDocument();
    expect(screen.getByText("Pune, India")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to open jobs" })).toHaveAttribute("href", "/jobs");
    const crumb = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumb).getByRole("link", { name: "Open jobs" })).toHaveAttribute("href", "/jobs");
    expect(within(crumb).getByText("Example Co")).toHaveAttribute("aria-current", "page");
  });

  it("says in the eyebrow on which day the job was last verified open (IDX-05)", () => {
    render(<JobDetail job={jobDetail({ last_verified_at: "2026-11-22T12:21:54Z" })} />);
    expect(screen.getByText(/^Open job · Verified open/)).toHaveTextContent(/^Open job · Verified open 22 Nov( 2026)?$/);
  });

  it("shows three tabs with their counts, Requirements first and selected", () => {
    render(<JobDetail job={withRequirements()} />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Requirements3", "Description1", "Facts6"]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", tabs[0].id);
  });

  it("moves between tabs with the arrow keys, and writes the tab into the address", async () => {
    const user = userEvent.setup();
    render(<JobDetail job={withRequirements()} />);
    screen.getByRole("tab", { name: /Requirements/ }).focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: /Description/ })).toHaveFocus();
    expect(screen.getByRole("tab", { name: /Description/ })).toHaveAttribute("aria-selected", "true");
    expect(window.location.search).toBe("?tab=desc");
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: /Requirements/ })).toHaveAttribute("aria-selected", "true");
    expect(window.location.search).toBe("");
  });

  it("opens the tab the address names", () => {
    window.history.replaceState(null, "", "/jobs/7?tab=facts");
    render(<JobDetail job={withRequirements()} />);
    expect(screen.getByRole("tab", { name: /Facts/ })).toHaveAttribute("aria-selected", "true");
  });
});

describe("the facts", () => {
  it("say where the posting came from and when it was last verified open (IDX-05)", async () => {
    render(<JobDetail job={jobDetail({ source: { ats: "lever", board: "example-co" }, last_verified_at: "2026-11-22T12:21:54Z" })} />);
    await openTab(/Facts/);
    expect(fact("Source")).toHaveTextContent("Lever");
    expect(fact("Verified open")).toHaveTextContent("22 Nov 12:21 UTC");
    expect(fact("Verified open").querySelector("time")).toHaveAttribute("datetime", "2026-11-22T12:21:54Z");
  });

  it("state employment type, pay and workplace as the posting gives them", async () => {
    render(<JobDetail job={jobDetail({ employment_type: "contract", pay: { min: 120000, max: 150000, currency: "USD" }, work_arrangements: ["hybrid"] })} />);
    await openTab(/Facts/);
    expect(fact("Employment type")).toHaveTextContent("Contract");
    expect(fact("Pay")).toHaveTextContent(/^USD.120,000 to USD.150,000 a year$/);
    expect(fact("Workplace")).toHaveTextContent("Hybrid");
  });

  it("say Not stated in the posting for pay and employment type it does not give, and Location: unknown for a place that was not read", async () => {
    render(<JobDetail job={jobDetail({ employment_type: "unknown", pay: null, location_raw: null, country: null, city: null, work_arrangements: [] })} />);
    await openTab(/Facts/);
    expect(fact("Employment type")).toHaveTextContent("Not stated in the posting");
    expect(fact("Pay")).toHaveTextContent("Not stated in the posting");
    expect(fact("Location")).toHaveTextContent("Location: unknown");
    expect(fact("Workplace")).toHaveTextContent("Remote: not stated");
  });

  it("keep what the posting wrote beside an unknown place", async () => {
    render(<JobDetail job={jobDetail({ location_raw: "Multiple locations", country: null, city: null })} />);
    await openTab(/Facts/);
    expect(fact("Location")).toHaveTextContent("Location: unknown · Posting says: Multiple locations");
  });

  it("are summed up beside the requirements, with a button to all of them", async () => {
    render(<JobDetail job={withRequirements({ pay: null, source: { ats: "ashby", board: "x" } })} />);
    const summary = screen.getByRole("region", { name: "Requirements read from the posting" });
    expect(within(summary).getByText("Pay").nextElementSibling).toHaveTextContent("Not stated");
    expect(within(summary).getByText("Source").nextElementSibling).toHaveTextContent("Ashby");
    await userEvent.setup().click(within(summary).getByRole("button", { name: "All posting facts" }));
    expect(screen.getByRole("tab", { name: /Facts/ })).toHaveAttribute("aria-selected", "true");
  });
});

describe("the description", () => {
  it("is shown as text, with no markup made from it (threat T-02-34)", async () => {
    render(<JobDetail job={jobDetail({ description: "Line one\nLine <b>two</b> <img src=x onerror=alert(1)>" })} />);
    await openTab(/Description/);
    const section = screen.getByRole("region", { name: "Job description" });
    expect([...section.querySelectorAll("p")].map((line) => line.textContent)).toEqual(["Line one", "Line <b>two</b> <img src=x onerror=alert(1)>"]);
    expect(section.querySelector("b, img")).toBeNull();
  });

  it("is split by its own headings, one section at a time, with a list of them and a previous/next pager", async () => {
    const user = userEvent.setup();
    const text = "About us\nWe build tools.\nWhat you will do\n- Ship features\n- Fix bugs\nYour expertise\n- 5 years of Python";
    render(<JobDetail job={jobDetail({ description: text })} />);
    await openTab(/Description/);
    const sections = screen.getByRole("navigation", { name: /Job description/ });
    expect(within(sections).getAllByRole("button").map((button) => button.textContent)).toEqual(["About us", "What you will do2", "Your expertise1"]);
    expect(screen.getByRole("region", { name: "Job description" })).toHaveTextContent("We build tools.");

    await user.click(screen.getByRole("button", { name: "Next section: What you will do" }));
    expect(within(sections).getByRole("button", { name: /What you will do/ })).toHaveAttribute("aria-current", "true");
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Ship features", "Fix bugs"]);

    await user.click(within(sections).getByRole("button", { name: /Your expertise/ }));
    expect(screen.getByRole("region", { name: "Job description" })).toHaveTextContent("5 years of Python");
  });

  it("says so when the posting has no text", async () => {
    render(<JobDetail job={jobDetail({ description: "" })} />);
    await openTab(/Description/);
    expect(within(screen.getByRole("region", { name: "Job description" })).getByText("Not stated in the posting")).toBeInTheDocument();
  });
});

describe("the link to the posting", () => {
  it("opens the posting safely from an open job (threat T-02-35)", () => {
    render(<JobDetail job={jobDetail({ title: "Role One", apply_url: "https://jobs.example.test/1" })} />);
    const link = screen.getByRole("link", { name: "View posting for Role One (opens in a new tab)" });
    expect(link).toHaveAttribute("href", "https://jobs.example.test/1");
    expect(link).toHaveAttribute("rel", "noopener noreferrer nofollow");
    expect(link).toHaveAttribute("target", "_blank");
  });

  it.each(["javascript:alert(1)", "data:text/html,hi", "ftp://files.example.test/x", "/relative"])("makes no link from %s", (url) => {
    render(<JobDetail job={jobDetail({ apply_url: url })} />);
    expect(screen.queryByRole("link", { name: /View posting/ })).not.toBeInTheDocument();
    expect(screen.getByText("No link in the posting")).toBeInTheDocument();
  });
});

describe("a closed job", () => {
  const closed = jobDetail({ status: "closed", closed_at: "2026-11-21T06:12:00Z" });

  it("says Closed with the date it closed", () => {
    render(<JobDetail job={closed} />);
    expect(screen.getByText("Closed")).toBeInTheDocument();
    expect(screen.getByText(/This job closed on/)).toHaveTextContent("This job closed on 21 Nov 06:12 UTC.");
    expect(screen.getByText("21 Nov 06:12 UTC").closest("time")).toHaveAttribute("datetime", "2026-11-21T06:12:00Z");
  });

  it("hides the link to the posting, which would send someone to a job that is gone", () => {
    render(<JobDetail job={closed} />);
    expect(screen.queryByRole("link", { name: /View posting/ })).not.toBeInTheDocument();
    expect(screen.queryByText("No link in the posting")).not.toBeInTheDocument();
  });

  it("still says it is closed when the time of closing was not recorded", () => {
    render(<JobDetail job={jobDetail({ status: "closed", closed_at: null })} />);
    expect(screen.getByText("Closed")).toBeInTheDocument();
    expect(screen.getByText(/This job has closed/)).toBeInTheDocument();
  });

  it("shows no Closed banner for an open job", () => {
    render(<JobDetail job={jobDetail()} />);
    expect(screen.queryByText("Closed")).not.toBeInTheDocument();
  });
});

describe("requirements", () => {
  it("counts them by importance, draws one segment each, and lists them as cards", () => {
    render(<JobDetail job={withRequirements()} />);
    expect(screen.getByRole("region", { name: "Requirements" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "1 required item, 2 preferred" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Requirements" })).toHaveTextContent("Required (1) · Preferred (2)");
    expect(item(/5 years of Python/)).toBeInTheDocument();
  });

  it("say they have not been extracted when the requirements are for another version of the posting", () => {
    render(<JobDetail job={jobDetail({ content_version: 2, requirements_version: 1, requirements: [] })} />);
    expect(screen.getAllByText("Requirements have not been extracted for this version yet.").length).toBeGreaterThan(0);
    expect(screen.queryByText("No requirements were found in this posting.")).not.toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument(); // nothing is plotted that the API did not give
  });

  it("say they have not been extracted when the posting was never read for requirements", () => {
    render(<JobDetail job={jobDetail({ content_version: 1, requirements_version: null, requirements: [] })} />);
    expect(screen.getAllByText("Requirements have not been extracted for this version yet.").length).toBeGreaterThan(0);
  });

  it("say none were found when the current version was read and held none", () => {
    render(<JobDetail job={jobDetail({ content_version: 3, requirements_version: 3, requirements: [] })} />);
    expect(screen.getAllByText("No requirements were found in this posting.").length).toBeGreaterThan(0);
    expect(screen.queryByText("Requirements have not been extracted for this version yet.")).not.toBeInTheDocument();
  });
});

describe("selecting a requirement", () => {
  it("opens the description with exactly its words marked, even after an emoji, and nothing else", async () => {
    render(<JobDetail job={withRequirements()} />);
    expect(marked()).toEqual([]);

    await userEvent.setup().click(item(/5 years of Python/));
    expect(screen.getByRole("tab", { name: /Description/ })).toHaveAttribute("aria-selected", "true");
    expect(marked()).toEqual(["5 years of Python"]);
    expect(screen.getByText(/is marked below/)).toHaveTextContent("Requirement 01 is marked below.");
  });

  it("scrolls the mark into view, announces it, and moves the focus to the description", async () => {
    render(<JobDetail job={withRequirements()} />);
    await userEvent.setup().click(item(/Experience with Kubernetes/));

    expect(scrollIntoView).toHaveBeenCalledWith({ block: "center" });
    expect(scrollIntoView.mock.contexts.at(-1)).toBe(document.querySelector("mark"));
    expect(screen.getByRole("status")).toHaveTextContent("Job sentence highlighted.");
    await waitFor(() => expect(screen.getByRole("region", { name: "Job description" })).toHaveFocus());
  });

  it("writes ?req= with the ordinal into the address, without moving the page", async () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    render(<JobDetail job={withRequirements()} />);
    await userEvent.setup().click(item(/Knowing Go/));
    expect(window.location.pathname).toBe("/jobs/7");
    expect(window.location.search).toBe("?req=3");
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("goes back to the cards marked as pressed, and another card moves the mark", async () => {
    const user = userEvent.setup();
    render(<JobDetail job={withRequirements()} />);
    await user.click(item(/5 years of Python/));
    await user.click(screen.getByRole("button", { name: "Back to requirements" }));
    expect(window.location.search).toBe("");
    await user.click(item(/Knowing Go/));
    expect(marked()).toEqual(["Knowing Go"]);
    expect(window.location.search).toBe("?req=3");
  });

  it("clears the mark and the address with Clear the mark", async () => {
    const user = userEvent.setup();
    render(<JobDetail job={withRequirements()} />);
    await user.click(item(/Knowing Go/));
    await user.click(screen.getByRole("button", { name: "Clear the mark" }));
    expect(marked()).toEqual([]);
    expect(window.location.search).toBe("?tab=desc");
  });

  it("keeps the other parts of the address when it adds ?req=", async () => {
    window.history.replaceState(null, "", "/jobs/7?utm=newsletter#top");
    render(<JobDetail job={withRequirements()} />);
    await userEvent.setup().click(item(/Knowing Go/));
    expect(window.location.search).toBe("?utm=newsletter&req=3");
    expect(window.location.hash).toBe("#top");
  });

  it("works from the keyboard alone", async () => {
    const user = userEvent.setup();
    render(<JobDetail job={withRequirements()} />);
    item(/Experience with Kubernetes/).focus();
    await user.keyboard("{Enter}");
    expect(marked()).toEqual(["Experience with Kubernetes"]);
  });
});

describe("opening the page with ?req=", () => {
  it("opens the description with that requirement marked at once", () => {
    window.history.replaceState(null, "", "/jobs/7?req=3");
    render(<JobDetail job={withRequirements()} />);
    expect(screen.getByRole("tab", { name: /Description/ })).toHaveAttribute("aria-selected", "true");
    expect(marked()).toEqual(["Knowing Go"]);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "center" });
  });

  it.each(["?req=9", "?req=abc", "?req=", "?req=-1", "?req=1.5", "?req=1e0", "?req=%3Cimg%3E", "?req=99999999999999999999"])(
    "ignores %s, which matches no requirement (threat T-02-37)",
    (query) => {
      window.history.replaceState(null, "", `/jobs/7${query}`);
      render(<JobDetail job={withRequirements()} />);
      expect(screen.getByRole("tab", { name: /Requirements/ })).toHaveAttribute("aria-selected", "true");
      expect(marked()).toEqual([]);
      expect(screen.getAllByRole("button").filter((button) => button.getAttribute("aria-pressed") === "true")).toHaveLength(0);
      expect(scrollIntoView).not.toHaveBeenCalled();
    },
  );

  it("does not read a missing ?req= as requirement number 0", () => {
    const first = requirementIn(DESCRIPTION, "5 years of Python", { ordinal: 0, importance: "required" });
    render(<JobDetail job={withRequirements({ requirements: [first] })} />);
    expect(marked()).toEqual([]);
  });

  it("can select the requirement numbered 0 when the address asks for it", () => {
    window.history.replaceState(null, "", "/jobs/7?req=0");
    const first = requirementIn(DESCRIPTION, "5 years of Python", { ordinal: 0, importance: "required" });
    render(<JobDetail job={withRequirements({ requirements: [first] })} />);
    expect(marked()).toEqual(["5 years of Python"]);
  });
});

describe("a citation that does not resolve", () => {
  // The span points at "Knowing Go" but the requirement's text says something else: the posting changed, or the span is wrong.
  const stale = (): JobDetailData => {
    const ok = requirementIn(DESCRIPTION, "5 years of Python", { ordinal: 1, importance: "required" });
    const wrong = { ...requirementIn(DESCRIPTION, "Knowing Go", { ordinal: 2, importance: "preferred" }), text: "Knowing Rust" };
    return withRequirements({ requirements: [ok, wrong] });
  };

  it("is withheld, with its text still readable, and has nothing to press", () => {
    render(<JobDetail job={stale()} />);
    const row = screen.getByText("Knowing Rust").closest("li")!;
    expect(within(row).getByText("Withheld: citation did not resolve")).toBeInTheDocument();
    expect(within(row).queryByRole("button")).not.toBeInTheDocument();
    expect(item(/5 years of Python/)).toBeInTheDocument();
  });

  it("is never highlighted, not even as a nearby sentence, when the address asks for it", () => {
    window.history.replaceState(null, "", "/jobs/7?req=2");
    render(<JobDetail job={stale()} />);
    expect(marked()).toEqual([]);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("is withheld when the span is off by one character: what counting UTF-16 units after the emoji would give", () => {
    const python = requirementIn(DESCRIPTION, "5 years of Python", { ordinal: 1 });
    const shifted = { ...python, span: { start: python.span.start + 1, end: python.span.end + 1 } };
    render(<JobDetail job={withRequirements({ requirements: [shifted] })} />);
    expect(screen.getByText("Withheld: citation did not resolve")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /5 years of Python/ })).not.toBeInTheDocument();
    expect(marked()).toEqual([]);
  });
});
