import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { recordView } from "@/test/record";
import { ok, renderWithApi } from "@/test/render";
import { GetStarted } from "./GetStarted";

const status = (key_set: boolean) => ({
  mode: "local",
  has_owner: true,
  model: { provider: "openai", key_set, key_last4: key_set ? "a1b2" : null, source: key_set ? "app" : null },
});
const READ = [
  { id: "9d3c6a52-0e1f-4b7d-8a2c-5f4e3d2c1b0a", original_filename: "invented.pdf", mime_type: "application/pdf", byte_size: 1, status: "succeeded", parse_error_code: null, hidden_text_chars: 0, created_at: "2026-11-23T05:00:00Z", parsed_at: "2026-11-23T05:00:09Z" },
];

describe("Get started on Today", () => {
  it("counts what is done in a ring, shows the seven setup steps, and offers what is left", async () => {
    renderWithApi(<GetStarted />, { "GET /v1/local/status": ok(status(true)), "GET /v1/me/record": ok(recordView()) });
    const panel = await screen.findByRole("region", { name: "Get started" });
    expect(within(panel).getByRole("img", { name: "1 of 2 get-started items done" })).toBeInTheDocument();
    const steps = within(panel).getByRole("list", { name: "Setup steps" });
    expect(within(steps).getAllByRole("listitem")).toHaveLength(7);
    expect(within(steps).getByText("Get started")).toHaveAttribute("aria-current", "step");
    expect(within(panel).getByText("Next: AI consent")).toBeInTheDocument();
    expect(within(panel).getByText("Done")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "Upload a resume" })).toHaveAttribute("href", "/onboarding");
    expect(within(panel).queryByRole("link", { name: "Add a key" })).not.toBeInTheDocument();
  });

  it("offers the key when it is missing", async () => {
    renderWithApi(<GetStarted />, { "GET /v1/local/status": ok(status(false)), "GET /v1/me/record": ok(recordView({ documents: READ })) });
    expect(await screen.findByRole("link", { name: "Add a key" })).toHaveAttribute("href", "/setup?next=%2Fapp%2Ftoday");
    expect(screen.getByRole("img", { name: "1 of 2 get-started items done" })).toBeInTheDocument();
  });

  it("goes away once the key is set and a resume was read", async () => {
    const { container, queryClient } = renderWithApi(<GetStarted />, { "GET /v1/local/status": ok(status(true)), "GET /v1/me/record": ok(recordView({ documents: READ })) });
    await vi.waitFor(() => expect(queryClient.getQueryData(["record", "view"])).toBeDefined());
    expect(container).toBeEmptyDOMElement();
  });
});
