import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { bodyOf, recordView } from "@/test/record";
import { fail, ok, renderWithApi } from "@/test/render";
import { PreferencesStep } from "./PreferencesStep";

function preference(over: Record<string, unknown> = {}) {
  return {
    id: "3b1e5c77-9d02-4f6a-8a14-6c0d2e8f7a11",
    kind: "other",
    value: "small teams",
    weight: 2,
    statement: "Small teams",
    source: "candidate_edit",
    created_at: "2026-11-23T05:00:00Z",
    notice: null,
    ...over,
  };
}

/** A record that keeps the preferences saved to it. */
function statefulRecord(initial: Record<string, unknown>[] = []) {
  let preferences = initial;
  const posted: Record<string, unknown>[] = [];
  return {
    posted,
    routes: {
      "GET /v1/me/record": () => ok(recordView({ preferences })),
      "POST /v1/me/preferences": async (request: Request) => {
        const body = (await bodyOf(request)) as Record<string, unknown>;
        posted.push(body);
        const saved = preference({
          id: `3b1e5c77-9d02-4f6a-8a14-6c0d2e8f7a${String(10 + posted.length)}`,
          kind: body.kind,
          statement: body.statement,
          weight: body.weight ?? -3,
          notice: body.kind === "untyped_dealbreaker" ? "not_guaranteed" : null,
        });
        preferences = [...preferences, saved];
        return ok({ preference: { ...saved, suggested_constraint: null }, record_version: 5 }, 201);
      },
    },
  };
}

const field = () => screen.getByRole("textbox", { name: "A preference, or something you will not accept" });

describe("onboarding step 6, the preferences", () => {
  it("explains constraints hide and preferences rank, and says when there are none yet", async () => {
    renderWithApi(<PreferencesStep />, statefulRecord().routes);
    expect(screen.getByText("Constraints hide")).toBeInTheDocument();
    expect(screen.getByText("Preferences rank")).toBeInTheDocument();
    expect(await screen.findByText("No preferences yet. Jobs will be ranked on fit alone.")).toBeInTheDocument();
    expect(screen.getByText("0 preferences, used for ranking")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "I would like this" })).toBeChecked();
  });

  it("saves a preference with its weight on the API's scale and lists it with its tag", async () => {
    const user = userEvent.setup();
    const { routes, posted } = statefulRecord();
    renderWithApi(<PreferencesStep />, routes);
    await screen.findByText("No preferences yet. Jobs will be ranked on fit alone.");
    await user.type(field(), "Large offices");
    await user.click(screen.getByRole("radio", { name: "I would rather avoid this" }));
    await user.click(screen.getByRole("button", { name: "Add" }));

    await waitFor(() => expect(posted).toEqual([{ kind: "other", statement: "Large offices", weight: -2 }]));
    const list = await screen.findByRole("list", { name: "Your preferences" });
    expect(within(list).getByText("Large offices")).toBeInTheDocument();
    expect(within(list).getByText("Would rather avoid")).toBeInTheDocument();
    expect(screen.getByText("1 preference, used for ranking")).toBeInTheDocument();
    expect(field()).toHaveValue("");
    expect(screen.getByRole("radio", { name: "I would like this" })).toBeChecked(); // back to the default
  });

  it("saves a dealbreaker as a preference and says it is not a guarantee", async () => {
    const user = userEvent.setup();
    const { routes, posted } = statefulRecord();
    renderWithApi(<PreferencesStep />, routes);
    await screen.findByText("No preferences yet. Jobs will be ranked on fit alone.");
    await user.type(field(), "No heavy travel");
    await user.click(screen.getByRole("radio", { name: "This is a dealbreaker" }));
    await user.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(posted).toEqual([{ kind: "untyped_dealbreaker", statement: "No heavy travel" }]));
    const list = await screen.findByRole("list", { name: "Your preferences" });
    expect(within(list).getByText("Dealbreaker")).toBeInTheDocument();
    expect(within(list).getByText("We cannot check this in job data, so it is a preference, not a guarantee.")).toBeInTheDocument();
  });

  it("asks for words instead of sending an empty preference", async () => {
    const user = userEvent.setup();
    const { routes, posted } = statefulRecord();
    renderWithApi(<PreferencesStep />, routes);
    await user.click(await screen.findByRole("button", { name: "Add" }));
    expect(await screen.findByText("Write what you prefer, or what you will not accept.")).toBeInTheDocument();
    expect(posted).toHaveLength(0);
  });

  it("empties the field and keeps nothing when the API refuses a protected characteristic", async () => {
    const user = userEvent.setup();
    renderWithApi(<PreferencesStep />, {
      "GET /v1/me/record": ok(recordView()),
      "POST /v1/me/preferences": fail(422, "validation_failed", { fields: [{ field: "statement", issue: "protected_characteristic" }] }),
    });
    await user.type(await screen.findByRole("textbox", { name: "A preference, or something you will not accept" }), "Something protected");
    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("We do not keep this in your record.");
    expect(field()).toHaveValue("");
  });

  it("removes a saved preference", async () => {
    const user = userEvent.setup();
    const removed: string[] = [];
    renderWithApi(<PreferencesStep />, {
      "GET /v1/me/record": ok(recordView({ preferences: [preference()] })),
      "DELETE /v1/me/preferences/3b1e5c77-9d02-4f6a-8a14-6c0d2e8f7a11": (request: Request) => {
        removed.push(request.url);
        return new Response(null, { status: 204 });
      },
    });
    await user.click(await screen.findByRole("button", { name: "Remove Small teams" }));
    await waitFor(() => expect(removed).toHaveLength(1));
  });
});
