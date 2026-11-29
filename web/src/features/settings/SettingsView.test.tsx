import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { account, AGREED, aiRoutes } from "@/test/record";
import { fail, ok, renderWithApi } from "@/test/render";
import { sectionFrom } from "./sections";
import { SettingsView } from "./SettingsView";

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
  window.location.hash = "";
});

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

const routes = (more: Record<string, unknown> = {}) => ({ ...aiRoutes(), "GET /v1/autonomy": ok(autonomy()), ...more });

describe("the settings sections", () => {
  it("lists the six sections, numbered, with a summary each read from the account", async () => {
    renderWithApi(<SettingsView initial="ai" local={false} />, routes());
    const list = screen.getByRole("tablist", { name: "Settings sections" });
    const tabs = within(list).getAllByRole("tab");
    expect(tabs.map((tab) => tab.querySelector("b")?.textContent)).toEqual([
      "AI processing",
      "Morning brief",
      "Introductions",
      "Autonomy",
      "Export your data",
      "Delete your account",
    ]);
    await waitFor(() => expect(tabs[0]).toHaveTextContent("01AI processingOn"));
    expect(tabs[1]).toHaveTextContent("Daily, not emailed");
    expect(tabs[2]).toHaveTextContent("Off");
    await waitFor(() => expect(tabs[3]).toHaveTextContent("Ask me first"));
    expect(tabs[4]).toHaveTextContent("One ZIP file, kept 7 days");
    expect(tabs[5]).toHaveTextContent("Cannot be undone");
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
  });

  it("shows one card at a time, and choosing a section puts it in the address", async () => {
    const user = userEvent.setup();
    renderWithApi(<SettingsView initial="ai" local={false} />, routes());
    expect(screen.getByRole("tabpanel", { name: "AI processing" })).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /Autonomy/ }));
    expect(await screen.findByRole("tabpanel", { name: "Autonomy" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "AI processing" })).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Autonomy/ })).toHaveAttribute("aria-selected", "true");
    expect(nav.replace).toHaveBeenCalledWith("/app/settings?section=auto", { scroll: false });
  });

  it("pages through the sections with Previous and Next, and says where it is", async () => {
    const user = userEvent.setup();
    renderWithApi(<SettingsView initial="ai" local={false} />, routes());
    expect(screen.getByText("Section 1 of 6")).toBeInTheDocument();
    const panel = screen.getByRole("tabpanel");
    expect(within(panel).queryByRole("button", { name: /^AI processing/ })).not.toBeInTheDocument(); // no Previous on the first
    await user.click(within(panel).getByRole("button", { name: "Morning brief" }));
    expect(await screen.findByText("Section 2 of 6")).toBeInTheDocument();
    await user.click(within(screen.getByRole("tabpanel")).getByRole("button", { name: "AI processing" }));
    expect(await screen.findByText("Section 1 of 6")).toBeInTheDocument();
  });

  it("moves between sections with the arrow keys", async () => {
    const user = userEvent.setup();
    renderWithApi(<SettingsView initial="ai" local={false} />, routes());
    screen.getByRole("tab", { name: /AI processing/ }).focus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("tab", { name: /Morning brief/ })).toHaveFocus();
    expect(screen.getByRole("tab", { name: /Morning brief/ })).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{End}");
    expect(screen.getByRole("tab", { name: /Delete your account/ })).toHaveFocus();
  });

  it("opens the card a design hash names, such as the Trust page's #s-delete", async () => {
    window.location.hash = "#s-delete";
    renderWithApi(<SettingsView initial="ai" local={false} />, routes());
    expect(await screen.findByRole("tabpanel", { name: "Delete your account" })).toBeInTheDocument();
  });

  it("says the brief is emailed and introductions are open when they are", async () => {
    const me = account(AGREED, {
      brief: { frequency: "weekly", weekday: 1 },
      consents: [
        { purpose: "ai_processing", ...AGREED, providers: ["Example Model Provider"], current_text_version: AGREED.text_version },
        { purpose: "brief_email", granted: true, granted_at: "2026-11-22T00:00:00Z", text_version: "x" },
        { purpose: "open_to_introductions", granted: true, granted_at: "2026-11-22T00:00:00Z", text_version: "y" },
      ],
    });
    renderWithApi(<SettingsView initial="ai" local={false} />, routes({ "GET /v1/me": ok(me) }));
    expect(await screen.findByRole("tab", { name: /Weekly, emailed/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Open to introductions/ })).toBeInTheDocument();
  });

  it("sends a person whose session ended to sign in and back to the same card", async () => {
    renderWithApi(<SettingsView initial="brief" local={false} />, routes({ "GET /v1/me": fail(401, "unauthenticated") }));
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/sign-in?next=%2Fapp%2Fsettings%3Fsection%3Dbrief"));
  });
});

describe("the address of a section", () => {
  it("reads the current names, the older ones and the design's hashes", () => {
    expect(sectionFrom("delete")).toBe("delete");
    expect(sectionFrom("privacy")).toBe("ai");
    expect(sectionFrom("autonomy")).toBe("auto");
    expect(sectionFrom("introductions")).toBe("intro");
    expect(sectionFrom("account")).toBe("delete");
    expect(sectionFrom(undefined, "#s-export")).toBe("export");
    expect(sectionFrom("nonsense")).toBe("ai");
    expect(sectionFrom(null)).toBe("ai");
  });
});
