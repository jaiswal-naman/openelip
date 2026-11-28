import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fail, ok, renderWithApi } from "@/test/render";
import { CostsView } from "./CostsView";

const nav = vi.hoisted(() => ({ replace: vi.fn() }));
// The real useSearchParams reads the address; so does this one. The page writes the address with history.replaceState.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace, push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

// An invented account and invented ledger rows (example_task is not a real task)
const me = ok({ id: "5c9d1e3f-4a6b-4c8d-8e2f-a3b4c5d6e780", email: "reader@example.test", timezone: "UTC", created_at: "2026-11-22T00:00:00Z" });
const LABEL = "Measured: sums of recorded model calls.";

const byMonth = (rows: unknown[], total = "1.120000", calls = 252) =>
  ok({ group_by: "month", currency: "USD", total_usd: total, model_calls: calls, rows, label: LABEL });
const byTask = (rows: unknown[], total = "1.120000", calls = 252) =>
  ok({ group_by: "task", currency: "USD", total_usd: total, model_calls: calls, rows, label: LABEL });

// The model names are invented too. example_task and October each used two models, so their rows list both.
const MONTHS = [
  {
    period: "2026-11",
    task: null,
    calls: 212,
    cost_usd: "0.480000",
    input_tokens: 120000,
    output_tokens: 30000,
    avg_latency_ms: 850,
    models: ["example/model-a"],
  },
  {
    period: "2026-10",
    task: null,
    calls: 40,
    cost_usd: "0.640000",
    input_tokens: 9000,
    output_tokens: 1200,
    avg_latency_ms: 1234,
    models: ["example/model-a", "example/model-b"],
  },
];
const TASKS = [
  {
    period: null,
    task: "example_task",
    calls: 200,
    cost_usd: "1.000000",
    input_tokens: 100000,
    output_tokens: 25000,
    avg_latency_ms: 1234,
    models: ["example/model-a", "example/model-b"],
  },
  {
    period: null,
    task: "ping",
    calls: 52,
    cost_usd: "0.004200",
    input_tokens: 5200,
    output_tokens: 1040,
    avg_latency_ms: 850,
    models: ["example/model-a"],
  },
];

const routes = (month: Response, task: Response) => ({
  "GET /v1/me": me,
  "GET /v1/control/costs": (request: Request) => (new URL(request.url).searchParams.get("group_by") === "task" ? task : month),
});

beforeEach(() => {
  nav.replace.mockReset();
  window.history.replaceState(null, "", "/control/costs");
});

describe("the costs page", () => {
  it("labels every figure as measured operational data from the ledger, and shows the total with its calls", async () => {
    renderWithApi(<CostsView />, routes(byMonth(MONTHS), byTask(TASKS)));
    expect(await screen.findByRole("heading", { level: 1, name: "My model cost" })).toBeInTheDocument();
    expect(screen.getByText("Measured operational data from the cost ledger.")).toBeInTheDocument();
    const total = await screen.findByRole("region", { name: /Total, all recorded calls/ });
    expect(total).toHaveTextContent("USD1.12");
    expect(total).toHaveTextContent("252 model calls");
    // the newest month, as a tag and its share of the total: 0.48 of 1.12
    expect(total).toHaveTextContent("Nov 2026 is 43% of the total, across 2 months");
  });

  it("sums calls, average latency over every call, and tokens in and out, and names every model", async () => {
    renderWithApi(<CostsView />, routes(byMonth(MONTHS), byTask(TASKS)));
    const total = await screen.findByRole("region", { name: /Total, all recorded calls/ });
    // (1234 ms x 200 + 850 ms x 52) / 252 calls = 1155 ms
    expect(within(total).getByText("Average latency").nextElementSibling).toHaveTextContent("1.2 s");
    expect(total).toHaveTextContent("Tokens in 105.2K");
    expect(total).toHaveTextContent("out 26K");
    expect(within(total).getByRole("img", { name: "Tokens: 105200 in, 26040 out" })).toBeInTheDocument();
    const models = within(total).getByRole("list", { name: "Models used" });
    expect(within(models).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["example/model-a", "example/model-b"]);
  });

  it("shows where the cost goes as a share bar with every task named", async () => {
    renderWithApi(<CostsView />, routes(byMonth(MONTHS), byTask(TASKS)));
    const where = await screen.findByRole("region", { name: /Where the cost goes/ });
    expect(within(where).getByRole("img", { name: /^Share of cost: 1 example_task, 0.0042 ping$/ })).toBeInTheDocument();
    expect(where).toHaveTextContent("example_task89%USD 1.00");
    expect(where).toHaveTextContent("ping<1%USD 0.0042");
  });

  it("folds all but the five largest tasks into one part when there are more than six", async () => {
    const many = Array.from({ length: 8 }, (_, index) => ({ ...TASKS[1], task: `task_${index}`, cost_usd: String(0.1 * (8 - index)) }));
    renderWithApi(<CostsView />, routes(byMonth(MONTHS, "3.6"), byTask(many, "3.6")));
    const where = await screen.findByRole("region", { name: /Where the cost goes/ });
    expect(within(where).getAllByRole("listitem")).toHaveLength(6);
    expect(where).toHaveTextContent("3 smaller tasks");
  });

  it("has a table by task with models, calls, average latency, tokens in and out, cost and share of the total", async () => {
    renderWithApi(<CostsView />, routes(byMonth(MONTHS), byTask(TASKS)));
    const table = await screen.findByRole("table", { name: /Model cost by task/ });
    expect(within(table).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Task",
      "Models",
      "Calls",
      "Avg latency",
      "Tokens in / out",
      "Cost",
      "Share of total",
    ]);
    const example = within(table).getByRole("row", { name: /example_task/ });
    expect(example).toHaveTextContent("200");
    // 100,000 is above 9,999, so it is shown compact with the exact value kept for screen readers and the hover title
    expect(example).toHaveTextContent("100K");
    expect(within(example).getByTitle("100,000")).toBeInTheDocument();
    expect(example).toHaveTextContent("USD 1.00");
    expect(example).toHaveTextContent("89%");
    expect(example).toHaveTextContent("1.2 s"); // a second or more: seconds
    expect(example).toHaveTextContent("example/model-aexample/model-b"); // a task that used two models lists both
    const ping = within(table).getByRole("row", { name: /ping/ });
    expect(ping).toHaveTextContent("USD 0.0042"); // a sub-cent cost to four decimals, never as zero
    expect(ping).toHaveTextContent("<1%"); // a real share is not shown as 0%
    expect(ping).toHaveTextContent("850 ms"); // under a second: milliseconds
  });

  it("filters rows by model without re-totalling the cost, and keeps the filter in the address", async () => {
    const user = userEvent.setup();
    renderWithApi(<CostsView />, routes(byMonth(MONTHS), byTask(TASKS)));
    const filters = await screen.findByRole("group", { name: "Filter rows by model" });
    expect(within(filters).getAllByRole("button").map((button) => button.textContent)).toEqual(["All models2", "model-a2", "model-b1"]);
    await user.click(within(filters).getByRole("button", { name: /model-b/ }));
    expect(within(filters).getByRole("button", { name: /model-b/ })).toHaveAttribute("aria-pressed", "true");
    const table = screen.getByRole("table", { name: /Model cost by task/ });
    expect(within(table).queryByRole("row", { name: /ping/ })).not.toBeInTheDocument();
    // the share is still of the whole total
    expect(within(table).getByRole("row", { name: /example_task/ })).toHaveTextContent("89%");
    expect(screen.getByRole("region", { name: /^By task/ })).toHaveTextContent("1 of 2 tasks · 200 calls");
    expect(window.location.search).toBe("?model=example%2Fmodel-b");
  });

  it("switches the table to months, newest first", async () => {
    const user = userEvent.setup();
    renderWithApi(<CostsView />, routes(byMonth(MONTHS), byTask(TASKS)));
    await user.click(await screen.findByRole("button", { name: "By month" }));
    const table = screen.getByRole("table", { name: /Model cost by month/ });
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows.map((row) => within(row).getByRole("rowheader").textContent)).toEqual(["Nov 2026", "Oct 2026"]);
    expect(rows[0]).toHaveTextContent("43%");
    expect(window.location.search).toBe("?by=month");
  });

  it("does not invent a share when nothing has a cost: a free fake provider shows no bar and no percentage", async () => {
    const free = [
      { period: null, task: "ping", calls: 3, cost_usd: "0.000000", input_tokens: 300, output_tokens: 60, avg_latency_ms: 2, models: ["example/model-a"] },
    ];
    const freeMonth = [
      { period: "2026-11", task: null, calls: 3, cost_usd: "0.000000", input_tokens: 300, output_tokens: 60, avg_latency_ms: 2, models: ["example/model-a"] },
    ];
    renderWithApi(<CostsView />, routes(byMonth(freeMonth, "0.000000", 3), byTask(free, "0.000000", 3)));
    const table = await screen.findByRole("table", { name: /by task/ });
    expect(within(table).getByRole("row", { name: /ping/ })).toHaveTextContent("USD 0.00");
    expect(within(table).getAllByText("No cost recorded")).toHaveLength(1);
    expect(screen.queryByRole("img", { name: /Share of cost/ })).not.toBeInTheDocument();
    expect(screen.getByText(/No cost has been recorded yet, so there is no share to show/)).toBeInTheDocument();
    expect(screen.getByRole("region", { name: /Total, all recorded calls/ })).toHaveTextContent("Nov 2026 is the only month so far");
    expect(screen.getByRole("region", { name: /Total, all recorded calls/ })).not.toHaveTextContent("%");
  });

  it("explains an empty ledger, with the one action that changes it, naming the signed-in person", async () => {
    renderWithApi(<CostsView />, routes(byMonth([], "0.000000", 0), byTask([], "0.000000", 0)));
    expect(await screen.findByText(/No model calls have been recorded for your account yet/)).toBeInTheDocument();
    expect(screen.getByText(/python -m app.platform.llm ping --email reader@example.test/)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("shows what failed with a Retry that works, and keeps the title and label on screen", async () => {
    const user = userEvent.setup();
    let attempt = 0;
    renderWithApi(<CostsView />, {
      "GET /v1/me": me,
      "GET /v1/control/costs": (request) => {
        if (++attempt <= 2) return fail(503, "dependency_unavailable"); // both group-by calls fail the first time
        return new URL(request.url).searchParams.get("group_by") === "task" ? byTask(TASKS) : byMonth(MONTHS);
      },
    });
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not load your model costs.");
    expect(alert).toHaveTextContent("A service this needs is unavailable. Try again shortly.");
    expect(screen.getByRole("heading", { name: "My model cost" })).toBeInTheDocument();

    await user.click(within(alert).getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("table", { name: /by task/ })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("sends someone whose session ended to sign in, and back here afterwards", async () => {
    renderWithApi(<CostsView />, routes(fail(401, "unauthenticated"), fail(401, "unauthenticated")));
    expect(await screen.findByText(/Your session has ended/)).toBeInTheDocument();
    expect(nav.replace).toHaveBeenCalledWith("/sign-in?next=%2Fcontrol%2Fcosts");
  });
});
