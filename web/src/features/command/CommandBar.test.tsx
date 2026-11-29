import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fail, ok, renderWithApi } from "@/test/render";
import { CommandBarProvider, useCommandBar } from "./CommandBar";
import { askHref, matches, rank } from "./commands";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/app/today",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }),
}));

// Invented data
const me = { id: "5c9d1e3f-4a6b-4c8d-8e2f-a3b4c5d6e780", email: "owner@example.test", timezone: "UTC", created_at: "2026-11-22T00:00:00Z", organizations: [] };
const job = (id: number, title: string, company: string) => ({ id, title, company_name: company });
const today = {
  local_date: "2026-11-29",
  timezone: "UTC",
  run: null,
  matches: [
    { decision_id: "d-1", job: job(11, "Backend Engineer", "Acme") },
    { decision_id: "d-2", job: job(12, "Data Engineer", "Globex") },
  ],
};
const board = {
  columns: [{ stage: "researching", campaigns: [{ id: "c-1", title: "Platform Engineer", company_name: "Initech", pending_approvals: 0 }] }],
};
const applications = [{ id: "a-1", job_id: 7, job_title: "Platform Lead", company_name: "Umbrella", status: "applied", events: [] }];
const record = { facts: [{ id: "f-1", kind: "skill", statement: "Wrote Rust services for payments", status: "confirmed" }] };

function Opener() {
  const bar = useCommandBar();
  return (
    <button type="button" onClick={bar.open}>
      Search
    </button>
  );
}

const signedIn = {
  "GET /v1/me": ok(me),
  "GET /v1/matches": ok(today),
  "GET /v1/campaigns": ok(board),
  "GET /v1/applications": ok(applications),
  "GET /v1/me/record": ok(record),
  "GET /v1/jobs": (request: Request) => {
    const q = new URL(request.url).searchParams.get("q") ?? "";
    return ok(q.includes("rust") ? [job(123, "Rust Developer", "Hooli"), job(124, "Senior Rust Engineer", "Pied Piper")] : []);
  },
};

function setup(routes: Record<string, Response | ((request: Request) => Response)> = signedIn, local = false) {
  const user = userEvent.setup();
  const view = renderWithApi(
    <CommandBarProvider local={local}>
      <Opener />
    </CommandBarProvider>,
    routes,
  );
  return { user, ...view };
}

async function openBar(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Search" }));
  return screen.findByRole("dialog", { name: "Command bar" });
}

const groupNames = () => screen.getAllByRole("group").map((group) => group.getAttribute("aria-labelledby") && document.getElementById(group.getAttribute("aria-labelledby")!)?.textContent);
const optionsIn = (name: string) => within(screen.getByRole("group", { name })).getAllByRole("option").map((option) => option.textContent);
const activeOption = () => {
  const id = screen.getByRole("combobox").getAttribute("aria-activedescendant");
  return id === null ? null : document.getElementById(id);
};

beforeEach(() => push.mockReset());

describe("opening and closing", () => {
  it("opens on ⌘K and on Ctrl+K, with the field focused, and Escape closes it and gives focus back", async () => {
    const { user } = setup();
    const button = screen.getByRole("button", { name: "Search" });
    button.focus();
    await user.keyboard("{Meta>}k{/Meta}");
    expect(await screen.findByRole("dialog", { name: "Command bar" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("combobox")).toHaveFocus());
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(button).toHaveFocus()); // React Aria gives focus back on the next frame

    await user.keyboard("{Control>}k{/Control}");
    expect(await screen.findByRole("dialog", { name: "Command bar" })).toBeInTheDocument();
    await user.keyboard("{Control>}k{/Control}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("opens from useCommandBar().open()", async () => {
    const { user } = setup();
    expect(await openBar(user)).toBeInTheDocument();
  });
});

describe("grouping", () => {
  it("lists the pages with the sidebar's names, today's matches and the actions before anything is typed", async () => {
    const { user, calls } = setup();
    await openBar(user);
    await screen.findByRole("group", { name: "Matches" });
    expect(groupNames()).toEqual(["Pages", "Matches", "Actions"]);
    expect(optionsIn("Pages").map((text) => text?.replace(/(Job search|Today|Agents|Control)$/, ""))).toEqual([
      "Today",
      "Why not",
      "Applications",
      "Jobs",
      "Your record",
      "Agent",
      "Agent runs",
      "Flight recorder",
      "Costs",
      "Evals",
      "Trust",
      "Settings",
    ]);
    expect(optionsIn("Matches")).toEqual(["Backend EngineerAcme", "Data EngineerGlobex"]);
    expect(optionsIn("Actions")).toEqual(["Ask the agent", "Switch to dark mode", "Start onboarding", "Open settings"]);
    // Nothing typed: the campaigns, applications, record and job index are not asked
    const asked = calls.map((request) => new URL(request.url).pathname);
    expect(asked).not.toContain("/v1/jobs");
    expect(asked).not.toContain("/v1/campaigns");
    expect(asked).not.toContain("/v1/me/record");
  });

  it("lists the hiring pages and the model key in local mode", async () => {
    const { user } = setup(signedIn, true);
    await openBar(user);
    await screen.findByRole("group", { name: "Matches" });
    const pages = optionsIn("Pages").join("|");
    for (const name of ["Roles", "New role", "Answers", "Team", "Model key"]) expect(pages).toContain(name);
  });

  it("finds applications, campaigns and record facts by what is typed", async () => {
    const { user } = setup();
    await openBar(user);
    await user.type(screen.getByRole("combobox"), "platform");
    expect(await screen.findByRole("group", { name: "Applications and campaigns" })).toBeInTheDocument();
    expect(optionsIn("Applications and campaigns")).toEqual(["Platform EngineerInitech · Researching", "Platform LeadUmbrella · Applied"]);

    await user.clear(screen.getByRole("combobox"));
    await user.type(screen.getByRole("combobox"), "payments");
    expect(await screen.findByRole("group", { name: "Record facts" })).toBeInTheDocument();
    expect(optionsIn("Record facts")[0]).toContain("Wrote Rust services for payments");
  });

  it("shows only public pages and the theme action to someone signed out, and asks for none of their data", async () => {
    const { user, calls } = setup({ "GET /v1/me": fail(401, "unauthenticated"), "GET /v1/jobs": ok([]) });
    await openBar(user);
    await waitFor(() => expect(optionsIn("Pages")).toEqual(["JobsJob search", "TrustControl"]));
    expect(optionsIn("Actions")).toEqual(["Switch to dark mode"]);
    expect(calls.map((request) => new URL(request.url).pathname)).toEqual(["/v1/me"]);
  });
});

describe("keyboard", () => {
  it("moves with the arrows, wraps at both ends, and opens the active item with Enter", async () => {
    const { user } = setup();
    await openBar(user);
    await user.type(screen.getByRole("combobox"), "costs");
    await waitFor(() => expect(activeOption()?.textContent).toBe("CostsControl"));
    expect(activeOption()).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowUp}");
    expect(activeOption()?.textContent).toBe("Ask the agent: “costs”"); // wrapped to the last
    await user.keyboard("{ArrowDown}");
    expect(activeOption()?.textContent).toBe("CostsControl");
    await user.keyboard("{Enter}");
    expect(push).toHaveBeenCalledWith("/control/costs");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("puts a page whose name starts with the text first", async () => {
    const { user } = setup();
    await openBar(user);
    await user.type(screen.getByRole("combobox"), "a");
    await waitFor(() => expect(optionsIn("Pages")[0]).toBe("ApplicationsJob search"));
  });
});

describe("job search", () => {
  it("asks the job index once typing pauses, for a few results, and Enter on a job opens it", async () => {
    const { user, calls } = setup();
    await openBar(user);
    // Keys with no pause between them, as a person types quickly: no pause reaches the debounce, so only the whole text is searched
    await userEvent.setup({ delay: null }).type(screen.getByRole("combobox"), "rust dev");
    expect(await screen.findByRole("group", { name: "Jobs" })).toBeInTheDocument();
    await waitFor(() => expect(optionsIn("Jobs")).toEqual(["Rust DeveloperHooli", "Senior Rust EngineerPied Piper"]));
    const searches = calls.filter((request) => new URL(request.url).pathname === "/v1/jobs").map((request) => new URL(request.url).searchParams);
    expect(searches.map((params) => params.get("q"))).toEqual(["rust dev"]);
    expect(searches[0].get("limit")).toBe("5");

    while (!activeOption()?.textContent?.startsWith("Rust Developer")) await user.keyboard("{ArrowDown}");
    await user.keyboard("{Enter}");
    expect(push).toHaveBeenCalledWith("/jobs/123");
  });

  it("does not ask the job index for a single letter", async () => {
    const { user, calls } = setup();
    await openBar(user);
    await user.type(screen.getByRole("combobox"), "r");
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(calls.some((request) => new URL(request.url).pathname === "/v1/jobs")).toBe(false);
  });
});

describe("actions", () => {
  it("asks the agent with the typed text", async () => {
    const { user } = setup();
    await openBar(user);
    await user.type(screen.getByRole("combobox"), "which match fits best?");
    await user.click(await screen.findByRole("option", { name: "Ask the agent: “which match fits best?”" }));
    expect(push).toHaveBeenCalledWith("/app/agent?q=which%20match%20fits%20best%3F");
  });

  it("switches the theme and remembers it", async () => {
    const { user } = setup();
    await openBar(user);
    await user.type(screen.getByRole("combobox"), "dark");
    await user.click(await screen.findByRole("option", { name: "Switch to dark mode" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(window.localStorage.getItem("theme")).toBe("dark");

    await openBar(user);
    await user.type(screen.getByRole("combobox"), "light");
    await user.click(await screen.findByRole("option", { name: "Switch to light mode" }));
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("starts onboarding and opens settings", async () => {
    const { user } = setup();
    await openBar(user);
    await user.type(screen.getByRole("combobox"), "onboarding");
    await user.click(await screen.findByRole("option", { name: "Start onboarding" }));
    expect(push).toHaveBeenLastCalledWith("/onboarding");
    await openBar(user);
    await user.type(screen.getByRole("combobox"), "open settings");
    await user.click(await screen.findByRole("option", { name: "Open settings" }));
    expect(push).toHaveBeenLastCalledWith("/app/settings");
  });

  it("announces how many results there are", async () => {
    const { user } = setup();
    await openBar(user);
    await user.type(screen.getByRole("combobox"), "flight");
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("2 results")); // the Flight recorder page and Ask the agent
  });
});

describe("matching rules", () => {
  it("needs every word, in any order and case", () => {
    expect(matches("eng back", "Backend Engineer")).toBe(true);
    expect(matches("eng front", "Backend Engineer")).toBe(false);
    expect(matches("  ", "anything")).toBe(true);
  });

  it("ranks names that start with the text first", () => {
    expect(rank(["Data Engineer", "Engineer", "Engineering Manager"], "eng", (name) => name)).toEqual(["Engineer", "Engineering Manager", "Data Engineer"]);
  });

  it("puts the question in the agent's address", () => {
    expect(askHref("  ")).toBe("/app/agent");
    expect(askHref("a & b")).toBe("/app/agent?q=a%20%26%20b");
  });
});
