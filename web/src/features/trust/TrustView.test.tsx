import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { fail, ok, renderWithApi } from "@/test/render";
import { pairTasks, splitReceives } from "./trust";
import { TrustView } from "./TrustView";

// Invented providers (example.test addresses are not real services). The sentences are the server's own (trust/routes.py).
const TASKS = ["ping", "resume.facts.roles", "job.requirements.extract", "match.evidence.score", "chat.turn", "embed"];
const PROVIDER = {
  name: "Example Model Provider",
  kind: "model_provider",
  purpose:
    "Connectivity self-test. Finds the jobs in a resume. Reads one public job posting. Judges each requirement. Takes one step of a chat. Turns job postings into vectors.",
  receives:
    "Invented test messages only. Resume lines and chat messages, which can identify a person. Public job text. Kept up to 30 days by the provider for abuse monitoring.",
  tasks: TASKS,
  data_classes: ["identified", "public", "synthetic"],
  retention_note: "Kept up to 30 days by the provider for abuse monitoring.",
  terms: { read_on: "2026-11-28", trains_on_data: false, log_retention_days: 30, zero_data_retention: "on_approval" as const },
  task_purposes: [],
};
const EMAIL = {
  name: "mail.example.test",
  kind: "email",
  purpose: "Delivers the sign-in codes this installation emails.",
  receives: "Email addresses and the sign-in codes sent to them.",
  tasks: [],
  data_classes: [],
  retention_note: null,
  terms: null,
  task_purposes: [],
};
const STATEMENT = "Copies made outside this system, for example an email that has already been delivered to someone else, cannot be reached by deletion.";

const list = (items: unknown[]) => ok({ items, outside_copies_statement: STATEMENT });

describe("the trust page", () => {
  it("draws where data goes, with every service the API names in words", async () => {
    renderWithApi(<TrustView />, { "GET /v1/privacy/subprocessors": list([PROVIDER, EMAIL]) });
    const diagram = await screen.findByRole("img", { name: /This server sends data to 2 services/ });
    expect(diagram).toHaveAccessibleName(
      "This server sends data to 2 services: Example Model Provider, model provider, for 6 tasks; mail.example.test, email host, for sign-in codes.",
    );
    const tiles = screen.getByLabelText("Services by kind");
    expect(within(tiles).getByText("Model providers").nextSibling).toHaveTextContent("1");
    expect(within(tiles).getByText("Email hosts").nextSibling).toHaveTextContent("1");
  });

  it("shows the provider's terms field by field, with the day they were read", async () => {
    renderWithApi(<TrustView />, { "GET /v1/privacy/subprocessors": list([PROVIDER, EMAIL]) });
    expect(await screen.findByText("As read on 2026-11-28")).toBeInTheDocument();
    expect(screen.getByText("API data is not used for training unless you agree to it.")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Kept up to 30 days by default" })).toBeInTheDocument();
    expect(screen.getByText("Needs Example Model Provider's approval.")).toBeInTheDocument();
  });

  it("lists every service in one table for screen readers", async () => {
    renderWithApi(<TrustView />, { "GET /v1/privacy/subprocessors": list([PROVIDER, EMAIL]) });
    const table = await screen.findByRole("table", { name: "Providers and sub-processors this server sends data to" });
    expect(within(table).getByRole("rowheader", { name: "Example Model Provider" })).toBeInTheDocument();
    expect(within(table).getByRole("rowheader", { name: "mail.example.test" })).toBeInTheDocument();
  });

  it("states what deletion cannot reach and links to deleting the account", async () => {
    renderWithApi(<TrustView />, { "GET /v1/privacy/subprocessors": list([PROVIDER, EMAIL]) });
    expect(await screen.findByText(STATEMENT)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Delete your account/ })).toHaveAttribute("href", "/app/settings?section=delete");
  });

  it("shows a provider's tasks, four at first, the data classes it receives with their labels, and its retention note", async () => {
    const user = userEvent.setup();
    renderWithApi(<TrustView />, { "GET /v1/privacy/subprocessors": list([PROVIDER, EMAIL]) });
    const tab = await screen.findByRole("tab", { name: /Example Model Provider/ });
    expect(tab).toHaveAttribute("aria-selected", "true");
    const panel = screen.getByRole("tabpanel");
    const tasks = within(panel).getByRole("list", { name: "Tasks sent to Example Model Provider" });
    expect(within(tasks).getAllByRole("listitem")).toHaveLength(4);
    expect(within(tasks).getAllByRole("listitem")[1]).toHaveTextContent("resume.facts.rolesFinds the jobs in a resume.");
    await user.click(within(panel).getByRole("button", { name: "Show all 6 tasks (2 more)" }));
    expect(within(tasks).getAllByRole("listitem")).toHaveLength(6);
    expect(within(panel).getByRole("button", { name: "Show fewer" })).toHaveAttribute("aria-expanded", "true");

    expect(within(panel).getByText("No personal data")).toBeInTheDocument();
    expect(within(panel).getByText("Can identify a person")).toBeInTheDocument();
    expect(within(panel).getByText("Public")).toBeInTheDocument();
    expect(within(panel).queryByText("Contact details removed")).not.toBeInTheDocument();
    expect(within(panel).getByText("Kept up to 30 days by the provider for abuse monitoring.")).toBeInTheDocument();
  });

  it("switches to the email host's tab, by click or arrow key", async () => {
    const user = userEvent.setup();
    renderWithApi(<TrustView />, { "GET /v1/privacy/subprocessors": list([PROVIDER, EMAIL]) });
    await user.click(await screen.findByRole("tab", { name: /mail\.example\.test/ }));
    const panel = screen.getByRole("tabpanel", { name: /mail\.example\.test/ });
    expect(panel).toHaveTextContent("Delivers the sign-in codes this installation emails.");
    expect(panel).toHaveTextContent("Email addresses and the sign-in codes sent to them.");
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: /Example Model Provider/ })).toHaveFocus();
    expect(screen.getByRole("tabpanel", { name: /Example Model Provider/ })).toBeInTheDocument();
  });

  it("says AI is off when no model provider is configured, and still shows the email host", async () => {
    renderWithApi(<TrustView />, { "GET /v1/privacy/subprocessors": list([EMAIL]) });
    expect(await screen.findByText("AI features are off on this server")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /mail\.example\.test/ })).toBeInTheDocument();
  });

  it("does not say AI is off when a model provider is in use", async () => {
    renderWithApi(<TrustView />, { "GET /v1/privacy/subprocessors": list([PROVIDER, EMAIL]) });
    await screen.findByRole("tablist");
    expect(screen.queryByText("AI features are off on this server")).not.toBeInTheDocument();
  });

  it("shows a kind it does not know as it came, instead of dropping it", async () => {
    renderWithApi(<TrustView />, { "GET /v1/privacy/subprocessors": list([{ ...EMAIL, name: "Future Service", kind: "storage" }]) });
    expect(await screen.findByRole("tab", { name: /Future Service/ })).toHaveTextContent("storage");
  });

  it("shows a loading state while the list loads", () => {
    renderWithApi(<TrustView />, { "GET /v1/privacy/subprocessors": () => new Promise<Response>(() => {}) });
    expect(screen.getByRole("status", { name: "Loading the list of providers" })).toBeInTheDocument();
  });

  it("shows what failed with a Retry that works", async () => {
    const user = userEvent.setup();
    let attempt = 0;
    renderWithApi(<TrustView />, {
      "GET /v1/privacy/subprocessors": () => (++attempt === 1 ? fail(503, "dependency_unavailable") : list([EMAIL])),
    });
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not load the list of providers.");
    await user.click(within(alert).getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("tablist")).toBeInTheDocument();
  });
});

describe("reading the server's words", () => {
  it("splits receives into the data classes the server names and the rest, word for word", () => {
    expect(splitReceives(PROVIDER.receives)).toEqual({
      classes: [
        expect.objectContaining({ sensitivity: "synthetic" }),
        expect.objectContaining({ sensitivity: "identified" }),
        expect.objectContaining({ sensitivity: "public" }),
      ],
      rest: "Kept up to 30 days by the provider for abuse monitoring.",
    });
    expect(splitReceives("Something else entirely.")).toEqual({ classes: [], rest: "Something else entirely." });
  });

  it("pairs each task with its own description when the server sends them", () => {
    const own = { ...PROVIDER, task_purposes: TASKS.map((code) => `What ${code} does. In two sentences.`) };
    expect(pairTasks(own)[1]).toEqual({ code: TASKS[1], text: `What ${TASKS[1]} does. In two sentences.` });
  });

  it("pairs tasks with sentences only when the counts match, and never guesses", () => {
    expect(pairTasks(PROVIDER)[0]).toEqual({ code: "ping", text: "Connectivity self-test." });
    const uneven = { ...PROVIDER, purpose: "Researcher planner: picks the next call. It never sees page text.", tasks: ["research.plan", "chat.turn", "embed"] };
    expect(pairTasks(uneven).every((task) => task.text === null)).toBe(true);
  });
});
