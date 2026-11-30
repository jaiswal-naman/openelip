import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { authKeys } from "@/features/auth/queries";
import { OPEN_TO_INTRODUCTIONS_TEXT_VERSION } from "@/features/introductions/api";
import { account, AGREED, aiRoutes, bodyOf, OUTSIDE_COPIES, PROVIDER, subprocessors, VERSION } from "@/test/record";
import { fail, ok, renderWithApi } from "@/test/render";
import { AiCard } from "./AiCard";
import { AutonomyCard, validUndoWindow } from "./AutonomyCard";
import { BriefCard } from "./BriefCard";
import { DeleteCard } from "./DeleteCard";
import { ExportSection } from "./ExportSection";
import { IntroCard } from "./IntroCard";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/app/settings",
  useSearchParams: () => new URLSearchParams(""),
  useRouter: () => ({ push: nav.push, replace: nav.replace, refresh: nav.refresh }),
}));

beforeEach(() => {
  nav.push.mockReset();
  nav.replace.mockReset();
  nav.refresh.mockReset();
});

describe("01 AI processing", () => {
  it("names the providers and the date agreed, links to Trust, and offers Withdraw", async () => {
    renderWithApi(<AiCard />, aiRoutes());
    expect(await screen.findByText(/You agreed on/)).toHaveTextContent(/You agreed on 22 Nov( 2026)? 10:00 UTC\. Providers: Example Model Provider\./);
    expect(screen.getByRole("link", { name: "Example Model Provider" })).toHaveAttribute("href", "/trust");
    expect(screen.getByRole("link", { name: /What is sent, and to whom/ })).toHaveAttribute("href", "/trust");
    expect(screen.getByText("On")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Withdraw" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Agree" })).not.toBeInTheDocument();
  });

  it("withdraws with one write, then says AI is off and offers the agreement again", async () => {
    const user = userEvent.setup();
    let agreed = true;
    const { calls } = renderWithApi(<AiCard />, {
      ...aiRoutes(),
      "GET /v1/me": () => ok(account(agreed ? AGREED : {})),
      "PATCH /v1/me": () => {
        agreed = false;
        return ok(account());
      },
    });
    await user.click(await screen.findByRole("button", { name: "Withdraw" }));
    expect(await screen.findByText("AI processing is withdrawn. AI features are off.")).toBeInTheDocument();
    const patch = calls.find((call) => call.method === "PATCH")!;
    expect(await bodyOf(patch)).toEqual({ consents: [{ purpose: "ai_processing", granted: false }] });
    expect(await screen.findByRole("button", { name: "Agree" })).toBeInTheDocument();
    expect(screen.getByText("Off")).toBeInTheDocument();
  });

  it("asks to agree again when the providers changed, and sends the version shown", async () => {
    const user = userEvent.setup();
    const { calls } = renderWithApi(<AiCard />, {
      ...aiRoutes(),
      "GET /v1/me": ok(account({ granted: true, granted_at: "2026-11-20T09:30:00Z", text_version: "000000000000" })),
      "PATCH /v1/me": ok(account(AGREED)),
    });
    expect(await screen.findByText("Agree again")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Agree" }));
    await waitFor(() => expect(calls.some((call) => call.method === "PATCH")).toBe(true));
    expect(await bodyOf(calls.find((call) => call.method === "PATCH")!)).toEqual({ consents: [{ purpose: "ai_processing", granted: true, text_version: VERSION }] });
  });

  it("says AI is off on this installation, and only that, when no model is configured", async () => {
    renderWithApi(<AiCard />, aiRoutes({ agreed: false, providers: [] }));
    expect(await screen.findByText("AI features are off on this installation")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Agree" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Withdraw" })).not.toBeInTheDocument();
  });
});

describe("02 Morning brief", () => {
  it("saves how often, the time zone and the email switch in one write, then says Saved", async () => {
    const user = userEvent.setup();
    const { calls } = renderWithApi(<BriefCard />, { "GET /v1/me": ok(account()), "PATCH /v1/me": ok(account({}, { brief: { frequency: "weekly", weekday: 1 } })) });
    await user.click(await screen.findByRole("radio", { name: "Weekly" }));
    expect(screen.getByLabelText("Day of the week")).toBeInTheDocument();
    const email = screen.getByRole("switch", { name: "Email me the brief" });
    expect(email).not.toBeChecked();
    expect(screen.getByText("Off. Decisions still appear on Today, and nothing is emailed.")).toBeInTheDocument();
    await user.click(email);
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Saved")).toBeInTheDocument();
    const body = (await bodyOf(calls.find((call) => call.method === "PATCH")!)) as { brief: unknown; timezone: string; consents: { purpose: string; granted: boolean }[] };
    expect(body.brief).toEqual({ frequency: "weekly", weekday: 1 });
    expect(body.timezone).toBe("UTC");
    expect(body.consents[0]).toMatchObject({ purpose: "brief_email", granted: true });
  });

  it("says nothing changed when the save fails", async () => {
    const user = userEvent.setup();
    renderWithApi(<BriefCard />, { "GET /v1/me": ok(account()), "PATCH /v1/me": fail(503, "dependency_unavailable") });
    await user.click(await screen.findByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Nothing was changed.");
  });
});

describe("03 Introductions", () => {
  const consent = (granted: boolean) => ({ purpose: "open_to_introductions", granted, granted_at: granted ? "2026-11-20T00:00:00Z" : null, text_version: granted ? OPEN_TO_INTRODUCTIONS_TEXT_VERSION : null });

  it("turns introductions on with the wording version, and off with granted false only", async () => {
    const user = userEvent.setup();
    let current = false;
    const me = () => account({}, { consents: [consent(current)] });
    const { calls } = renderWithApi(<IntroCard />, {
      "GET /v1/me": () => ok(me()),
      "PATCH /v1/me": async (request) => {
        current = ((await request.clone().json()) as { consents: { granted: boolean }[] }).consents[0]!.granted;
        return ok(me());
      },
    });
    const toggle = await screen.findByRole("switch", { name: "Open to introductions from employers" });
    expect(screen.getByText("Off. Asks you have already received stay open, and no new ones arrive.")).toBeInTheDocument();
    await user.click(toggle);
    await waitFor(() => expect(screen.getByRole("switch", { name: "Open to introductions from employers" })).toBeChecked());
    expect(await bodyOf(calls.filter((call) => call.method === "PATCH")[0]!)).toEqual({
      consents: [{ purpose: "open_to_introductions", granted: true, text_version: OPEN_TO_INTRODUCTIONS_TEXT_VERSION }],
    });
    await user.click(screen.getByRole("switch", { name: "Open to introductions from employers" }));
    await waitFor(() => expect(calls.filter((call) => call.method === "PATCH")).toHaveLength(2));
    expect(await bodyOf(calls.filter((call) => call.method === "PATCH")[1]!)).toEqual({ consents: [{ purpose: "open_to_introductions", granted: false }] });
  });

  it("says where employers are blocked: the constraints of the record", async () => {
    renderWithApi(<IntroCard />, { "GET /v1/me": ok(account()) });
    expect(await screen.findByRole("link", { name: "Block employers in your constraints" })).toHaveAttribute("href", "/app/record?tab=constraints");
  });
});

describe("04 Autonomy", () => {
  const autonomy = (over: Record<string, unknown> = {}) => ({
    version: "v1hash",
    actions: {
      submit_application: { level: "ask_first", allowed_levels: ["ask_first"] },
      send_follow_up: { level: "ask_first", allowed_levels: ["ask_first", "never"] },
      twin_answer: { level: "ask_first", allowed_levels: ["ask_first", "tell_me_after", "never"] },
    },
    profile_sharing: "Only when you accept an introduction.",
    undo_window_minutes: 10,
    campaign_budget_default_usd: "0.75",
    ...over,
  });

  it("shows locked rows as a tag with the reason, and offers only the allowed levels", async () => {
    renderWithApi(<AutonomyCard />, { "GET /v1/autonomy": ok(autonomy()) });
    expect(await screen.findByText(/The system never submits an application for you/)).toBeInTheDocument();
    expect(screen.queryByRole("radiogroup", { name: "Submit an application" })).not.toBeInTheDocument();
    expect(within(screen.getByRole("radiogroup", { name: "Send a follow-up" })).getAllByRole("radio")).toHaveLength(2);
    expect(within(screen.getByRole("radiogroup", { name: "Answer an employer's question" })).getAllByRole("radio")).toHaveLength(3);
    expect(screen.getByText("Only when you accept an introduction")).toBeInTheDocument();
    expect(screen.getByText(/Default budget for a new campaign/)).toHaveTextContent("Default budget for a new campaign: USD 0.75");
  });

  it("saves a change at once with If-Match and says it applies to new actions", async () => {
    const user = userEvent.setup();
    const put = vi.fn(async (request: Request) => {
      expect(request.headers.get("If-Match")).toBe('"v1hash"');
      expect(await request.json()).toEqual({ actions: { send_follow_up: { level: "never" } }, undo_window_minutes: null });
      return ok(autonomy({ version: "v2", actions: { ...autonomy().actions, send_follow_up: { level: "never", allowed_levels: ["ask_first", "never"] } } }));
    });
    renderWithApi(<AutonomyCard />, { "GET /v1/autonomy": ok(autonomy()), "PUT /v1/autonomy": put });
    await user.click(within(await screen.findByRole("radiogroup", { name: "Send a follow-up" })).getByRole("radio", { name: "Never" }));
    expect(await screen.findByText("Saved. Applies to new actions from now.")).toBeInTheDocument();
    expect(put).toHaveBeenCalledTimes(1);
  });

  it("puts the row back and says why when the server refuses a level", async () => {
    const user = userEvent.setup();
    renderWithApi(<AutonomyCard />, {
      "GET /v1/autonomy": ok(autonomy()),
      "PUT /v1/autonomy": fail(422, "autonomy_not_allowed", { action_type: "send_follow_up", requested_level: "never", allowed_levels: ["ask_first"] }),
    });
    await user.click(within(await screen.findByRole("radiogroup", { name: "Send a follow-up" })).getByRole("radio", { name: "Never" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Your choice was put back.");
    expect(within(screen.getByRole("radiogroup", { name: "Send a follow-up" })).getByRole("radio", { name: "Ask me first" })).toBeChecked();
  });

  it("refuses an undo window outside 1 to 60 without a write, and saves one inside", async () => {
    const user = userEvent.setup();
    const put = vi.fn(async (request: Request) => {
      expect(await request.json()).toEqual({ actions: null, undo_window_minutes: 30 });
      return ok(autonomy({ undo_window_minutes: 30 }));
    });
    renderWithApi(<AutonomyCard />, { "GET /v1/autonomy": ok(autonomy()), "PUT /v1/autonomy": put });
    const field = await screen.findByLabelText(/Undo window for follow-ups/);
    await user.clear(field);
    await user.type(field, "90");
    await user.click(screen.getByRole("button", { name: "Save undo window" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Enter a whole number from 1 to 60.");
    expect(put).not.toHaveBeenCalled();
    await user.clear(field);
    await user.type(field, "30");
    await user.click(screen.getByRole("button", { name: "Save undo window" }));
    expect(await screen.findByText("Saved")).toBeInTheDocument();
    expect(put).toHaveBeenCalledTimes(1);
  });

  it("knows which undo windows the API accepts", () => {
    expect(["1", "60", " 10 "].every(validUndoWindow)).toBe(true);
    expect(["0", "61", "1.5", "", "ten"].some(validUndoWindow)).toBe(false);
  });
});

describe("05 Export your data", () => {
  const REQUEST = "5a1d3c9e-7b2f-4e08-9c64-0d1e2f3a4b5c";
  const exportRequest = (over: Record<string, unknown> = {}) => ({
    id: REQUEST,
    kind: "export",
    status: "queued",
    requested_at: "2026-11-23T05:00:00Z",
    completed_at: null,
    download: null,
    format: "scoutwell-export-1",
    ...over,
  });
  const READY = exportRequest({
    status: "succeeded",
    completed_at: "2026-11-23T05:00:09Z",
    download: { method: "GET", path: `/v1/privacy/requests/${REQUEST}/download`, available_until: "2026-11-30T05:00:09Z" },
  });

  function Holder() {
    const [id, setId] = useState<string | null>(null);
    return <ExportSection requestId={id} onRequested={setId} pollMs={5} />;
  }

  it("lists what the ZIP holds, asks once, polls until it is ready, then links to the download", async () => {
    const user = userEvent.setup();
    const stages = [exportRequest(), exportRequest({ status: "running" }), READY];
    let polled = 0;
    const { calls } = renderWithApi(<Holder />, {
      "POST /v1/privacy/exports": ok(exportRequest(), 202),
      [`GET /v1/privacy/requests/${REQUEST}`]: () => ok(stages[Math.min(polled++, 2)]),
    });
    expect(within(screen.getByRole("list", { name: "What the ZIP file holds" })).getAllByRole("listitem")).toHaveLength(5);
    await user.click(screen.getByRole("button", { name: "Export all data" }));
    expect(await screen.findByText("Export requested")).toBeInTheDocument();
    const link = await screen.findByRole("link", { name: "Download your data (ZIP)" });
    expect(link).toHaveAttribute("href", `/v1/privacy/requests/${REQUEST}/download`);
    expect(screen.getByText(/Available until/)).toHaveTextContent(/30 Nov( 2026)? 05:00 UTC/);
    expect(calls.find((call) => call.method === "POST")!.headers.get("Idempotency-Key")).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("says an export failed and that nothing was lost", async () => {
    const user = userEvent.setup();
    renderWithApi(<Holder />, {
      "POST /v1/privacy/exports": ok(exportRequest(), 202),
      [`GET /v1/privacy/requests/${REQUEST}`]: ok(exportRequest({ status: "failed" })),
    });
    await user.click(screen.getByRole("button", { name: "Export all data" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The export failed. Nothing was lost. Try again.");
    expect(screen.getByRole("button", { name: "Export again" })).toBeInTheDocument();
  });
});

describe("06 Delete your account", () => {
  const routes = (more: Record<string, unknown> = {}) => ({ ...aiRoutes(), "GET /v1/privacy/subprocessors": subprocessors(PROVIDER), ...more });

  async function ask(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole("button", { name: "Delete account" }));
    return screen.findByRole("group", { name: "Delete your account and everything in it?" });
  }

  it("asks first, lists what is removed and what cannot be reached, and will not delete before a code is sent", async () => {
    const user = userEvent.setup();
    renderWithApi(<DeleteCard local={false} />, routes());
    const confirm = await ask(user);
    expect(within(confirm).getAllByRole("listitem").map((item) => item.textContent)).toContain("Your hard constraints");
    expect(await within(confirm).findByText(OUTSIDE_COPIES)).toBeInTheDocument();
    expect(within(confirm).queryByRole("button", { name: "Delete my account" })).not.toBeInTheDocument();
    await user.click(within(confirm).getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Delete account" })).toBeInTheDocument();
  });

  it("server mode: sends a code, deletes with it, forgets the account and goes to the confirmation page", async () => {
    const user = userEvent.setup();
    const { calls, queryClient } = renderWithApi(<DeleteCard local={false} />, routes({
      "POST /v1/auth/codes": ok({ expires_in_seconds: 600 }, 202),
      "POST /v1/privacy/deletion": ok({ id: "x", kind: "deletion", status: "queued", requested_at: "2026-11-23T05:00:00Z", completed_at: null, download: null, format: null, revoked: { sessions: 1 } }, 202),
    }));
    const confirm = await ask(user);
    await user.click(within(confirm).getByRole("button", { name: "Send code" }));
    expect(await within(confirm).findByText(/We sent a six-digit code to/)).toHaveTextContent("asha@example.com. It is valid for 10 minutes.");
    const button = within(confirm).getByRole("button", { name: "Delete my account" });
    expect(button).toBeDisabled();
    await user.type(within(confirm).getByRole("textbox", { name: "Code from the email" }), "123 456");
    await user.click(button);
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/app/settings/deleted"));
    expect(await bodyOf(calls.find((call) => new URL(call.url).pathname === "/v1/privacy/deletion")!)).toEqual({ code: "123456" });
    expect(queryClient.getQueryData(authKeys.me)).toBeNull();
  });

  it("server mode: a wrong code changes nothing and says how many tries are left", async () => {
    const user = userEvent.setup();
    renderWithApi(<DeleteCard local={false} />, routes({
      "POST /v1/auth/codes": ok({ expires_in_seconds: 600 }, 202),
      "POST /v1/privacy/deletion": fail(401, "code_invalid", { attempts_remaining: 4 }),
    }));
    const confirm = await ask(user);
    await user.click(within(confirm).getByRole("button", { name: "Send code" }));
    await user.type(await within(confirm).findByRole("textbox", { name: "Code from the email" }), "000000");
    await user.click(within(confirm).getByRole("button", { name: "Delete my account" }));
    expect(await within(confirm).findByText("That code does not match or has expired. Nothing was deleted. 4 tries left.")).toBeInTheDocument();
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it("local mode: asks to type DELETE, sends no code, and deletes with the typed word", async () => {
    const user = userEvent.setup();
    const { calls } = renderWithApi(<DeleteCard local />, routes({
      "POST /v1/privacy/deletion": ok({ id: "x", kind: "deletion", status: "queued", requested_at: "2026-11-23T05:00:00Z", completed_at: null, download: null, format: null, revoked: { sessions: 1 } }, 202),
    }));
    const confirm = await ask(user);
    expect(within(confirm).queryByRole("button", { name: "Send code" })).not.toBeInTheDocument();
    const button = within(confirm).getByRole("button", { name: "Delete account" });
    expect(button).toBeDisabled();
    await user.type(within(confirm).getByRole("textbox", { name: "Type DELETE to confirm" }), "DELETE");
    await user.click(button);
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/app/settings/deleted"));
    expect(calls.some((call) => new URL(call.url).pathname === "/v1/auth/codes")).toBe(false);
    expect(await bodyOf(calls.find((call) => new URL(call.url).pathname === "/v1/privacy/deletion")!)).toEqual({ confirm: "DELETE" });
  });
});
