import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { bodyOf, recordView } from "@/test/record";
import { fail, ok, renderWithApi } from "@/test/render";
import { ConstraintsStep } from "./ConstraintsStep";

/** A saved hard constraint as the API shows it: every typed field is there, null where the kind does not use it. */
function constraint(kind: string, statement: string, fields: Record<string, unknown> = {}) {
  return {
    id: `7c2d9e41-5a6b-4c3d-8e9f-0a1b2c3d4e${kind.length}`,
    kind,
    statement,
    source: "candidate_edit",
    created_at: "2026-11-23T05:00:00Z",
    country_codes: null,
    cities: null,
    arrangements: null,
    employment_types: null,
    seniorities: null,
    salary_floor: null,
    company_names: null,
    ...fields,
  };
}

/** A record that remembers the constraints saved to it, like the real one. */
function statefulRecord(initial: unknown[] = []) {
  let constraints = initial;
  const posted: unknown[] = [];
  return {
    posted,
    routes: {
      "GET /v1/me/record": () => ok(recordView({ constraints })),
      "POST /v1/me/constraints": async (request: Request) => {
        const body = (await bodyOf(request)) as { kind: string; statement: string };
        posted.push(body);
        const saved = constraint(body.kind, body.statement, body);
        constraints = [...constraints.filter((item) => (item as { kind: string }).kind !== body.kind), saved];
        return ok({ constraint: saved, record_version: 4 }, 201);
      },
    },
  };
}

const row = (name: string) => screen.getByRole("heading", { level: 3, name }).closest("li")!;

describe("onboarding step 5, the hard constraints", () => {
  it("lists the seven kinds as rows, all closed and not enforced, with a 0 of 7 meter", async () => {
    const { routes } = statefulRecord();
    renderWithApi(<ConstraintsStep />, routes);
    expect(await screen.findByRole("img", { name: "0 of 7 constraints enforced" })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual([
      "Location",
      "Remote policy",
      "Work authorization",
      "Salary floor",
      "Employment type",
      "Seniority",
      "Excluded companies",
    ]);
    expect(screen.getAllByText("Not set (not enforced)")).toHaveLength(7);
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument(); // nothing open until Set
  });

  it("shows a saved constraint as confirmed, with Edit, and counts it on the meter", async () => {
    const { routes } = statefulRecord([constraint("remote_policy", "You will only see hybrid or remote jobs.", { arrangements: ["hybrid", "remote"] })]);
    renderWithApi(<ConstraintsStep />, routes);
    expect(await screen.findByRole("img", { name: "1 of 7 constraints enforced" })).toBeInTheDocument();
    const remote = row("Remote policy");
    expect(within(remote).getByText("You will only see hybrid or remote jobs.")).toBeInTheDocument();
    expect(within(remote).getByText("Confirmed")).toBeInTheDocument();
    expect(within(remote).getByRole("button", { name: "Edit Remote policy" })).toBeInTheDocument();
  });

  it("reads the answer back before anything is saved, and Confirm saves exactly that sentence", async () => {
    const user = userEvent.setup();
    const { routes, posted } = statefulRecord();
    renderWithApi(<ConstraintsStep />, routes);
    await user.click(await screen.findByRole("button", { name: "Set Remote policy" }));
    await user.click(screen.getByRole("checkbox", { name: "Hybrid" }));
    await user.click(screen.getByRole("checkbox", { name: "Remote" }));
    await user.click(screen.getByRole("button", { name: "Read it back" }));

    expect(screen.getByText(/We will enforce:/)).toHaveTextContent("We will enforce: You will only see hybrid or remote jobs.. Is that right?");
    expect(posted).toHaveLength(0); // nothing is sent until Confirm
    await user.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(posted).toEqual([{ kind: "remote_policy", statement: "You will only see hybrid or remote jobs.", arrangements: ["hybrid", "remote"] }]));
    expect(await screen.findByRole("img", { name: "1 of 7 constraints enforced" })).toBeInTheDocument();
    expect(within(row("Remote policy")).getByText("Confirmed")).toBeInTheDocument();
  });

  it("says what is missing instead of reading back an empty answer, and Change goes back to the fields", async () => {
    const user = userEvent.setup();
    const { routes } = statefulRecord();
    renderWithApi(<ConstraintsStep />, routes);
    await user.click(await screen.findByRole("button", { name: "Set Seniority" }));
    await user.click(screen.getByRole("button", { name: "Read it back" }));
    expect(await screen.findByText("Choose at least one level you accept.")).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "Senior" }));
    await user.click(screen.getByRole("button", { name: "Read it back" }));
    await user.click(screen.getByRole("button", { name: "Change" }));
    expect(screen.getByRole("checkbox", { name: "Senior" })).toBeChecked(); // the answer is kept
  });

  it("closes the row without saving on Cancel", async () => {
    const user = userEvent.setup();
    const { routes, posted } = statefulRecord();
    renderWithApi(<ConstraintsStep />, routes);
    await user.click(await screen.findByRole("button", { name: "Set Excluded companies" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Set Excluded companies" })).toBeInTheDocument();
    expect(posted).toHaveLength(0);
  });

  it("offers a preference instead when the API says the constraint cannot be enforced", async () => {
    const user = userEvent.setup();
    const sent: unknown[] = [];
    renderWithApi(<ConstraintsStep />, {
      "GET /v1/me/record": ok(recordView()),
      "POST /v1/me/constraints": fail(422, "constraint_not_enforceable", {
        supported_kinds: [],
        suggested_preference: { kind: "untyped_dealbreaker", statement: "You will only see on-site jobs." },
      }),
      "POST /v1/me/preferences": async (request) => {
        sent.push(await bodyOf(request));
        return ok({ preference: { id: "p1", kind: "untyped_dealbreaker", value: "x", weight: -3, statement: "x", source: "candidate_edit", created_at: "2026-11-23T05:00:00Z", notice: "not_guaranteed" }, record_version: 5 }, 201);
      },
    });
    await user.click(await screen.findByRole("button", { name: "Set Remote policy" }));
    await user.click(screen.getByRole("checkbox", { name: "On-site" }));
    await user.click(screen.getByRole("button", { name: "Read it back" }));
    await user.click(screen.getByRole("button", { name: "Confirm" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("This cannot be checked against job postings as a hard rule, so it cannot be guaranteed.");
    await user.click(within(alert).getByRole("button", { name: "Save as a preference instead" }));
    await waitFor(() => expect(sent).toEqual([{ kind: "untyped_dealbreaker", statement: "You will only see on-site jobs." }]));
    expect(within(row("Remote policy")).getByText(/Saved as a preference instead\./)).toBeInTheDocument();
  });

  it("says what failed, with Retry, when the record cannot be loaded", async () => {
    renderWithApi(<ConstraintsStep />, { "GET /v1/me/record": fail(503, "dependency_unavailable") });
    expect(await screen.findByText("Could not load your constraints.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});
