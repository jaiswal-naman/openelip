import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { INDEPENDENCE_STATEMENT, PRODUCT_NAME } from "@/lib/product";
import { fail, ok, renderWithApi } from "@/test/render";
import { SiteFooter } from "./SiteFooter";
import { CommandBarProvider, useCommandBar } from "@/features/command/CommandBar";
import { RegisterNav } from "./RegisterNav";
import { SiteHeader } from "./SiteHeader";
import { ThemeIconButton, ThemeSwitch } from "./ThemeToggle";

vi.mock("next/navigation", () => ({
  usePathname: () => "/jobs",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

describe("ThemeSwitch", () => {
  it("is a switch named Dark mode that starts off when the system is light", () => {
    render(<ThemeSwitch />);
    const toggle = screen.getByRole("switch", { name: "Dark mode" });
    expect(toggle).not.toBeChecked();
  });

  it("turns dark on and remembers it, and the visible words become Light mode", async () => {
    const user = userEvent.setup();
    const { container } = render(<ThemeSwitch />);
    await user.click(screen.getByRole("switch", { name: "Dark mode" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(window.localStorage.getItem("theme")).toBe("dark");
    expect(screen.getByRole("switch", { name: "Dark mode" })).toBeChecked();
    expect(container).toHaveTextContent("Light mode");
    await user.click(screen.getByRole("switch", { name: "Dark mode" }));
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("starts on when the person chose dark before", () => {
    document.documentElement.dataset.theme = "dark";
    render(<ThemeSwitch />);
    expect(screen.getByRole("switch", { name: "Dark mode" })).toBeChecked();
  });

  it("can be used from the keyboard alone", async () => {
    const user = userEvent.setup();
    render(<ThemeSwitch />);
    await user.tab();
    await user.keyboard(" ");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
});

describe("ThemeIconButton", () => {
  it("says what it will switch to", async () => {
    const user = userEvent.setup();
    render(<ThemeIconButton />);
    await user.click(screen.getByRole("button", { name: "Switch to dark mode" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeInTheDocument();
  });
});

describe("SiteHeader", () => {
  const signedOut = { "GET /v1/me": fail(401, "unauthenticated") };

  it("has the landmarks, the product name, the two links and a way to sign in", async () => {
    renderWithApi(<CommandBarProvider><SiteHeader /></CommandBarProvider>, signedOut);
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: `${PRODUCT_NAME} home` })).toHaveAttribute("href", "/");
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Jobs" })).toHaveAttribute("href", "/jobs");
    expect(within(nav).getByRole("link", { name: "Trust" })).toHaveAttribute("href", "/trust");
    expect(await screen.findByRole("link", { name: "Sign in" })).toBeInTheDocument();
  });

  it("marks the page you are on, for screen readers as well as the eye", () => {
    renderWithApi(<CommandBarProvider><SiteHeader /></CommandBarProvider>, signedOut);
    expect(screen.getByRole("link", { name: "Jobs" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Trust" })).not.toHaveAttribute("aria-current");
  });

  it("in local mode the product name opens Today, since there is no signed-out home to go back to", () => {
    renderWithApi(<CommandBarProvider><RegisterNav local /></CommandBarProvider>, signedOut);
    expect(screen.getByRole("link", { name: `${PRODUCT_NAME} home` })).toHaveAttribute("href", "/app/today");
  });

  const me = { id: "5c9d1e3f-4a6b-4c8d-8e2f-a3b4c5d6e780", email: "reader@example.test", timezone: "UTC", created_at: "2026-11-22T00:00:00Z" };
  const signedIn = (approvals: unknown[] = [], runs: unknown[] = []) => ({
    "GET /v1/me": ok(me),
    "GET /v1/approvals": ok(approvals),
    "GET /v1/control/runs": ok({ runs, server_time: "2026-11-29T10:00:00Z", next_cursor: null }),
  });

  it("lists the Agent first in the Agents group", async () => {
    renderWithApi(<CommandBarProvider><RegisterNav local={false} /></CommandBarProvider>, signedIn());
    const agents = within(await screen.findByRole("list", { name: "Agents" }));
    expect(agents.getAllByRole("link").map((link) => link.textContent)).toEqual(["Agent", "Agent runs", "Flight recorder"]);
    expect(agents.getByRole("link", { name: "Agent" })).toHaveAttribute("href", "/app/agent");
  });

  it("counts what waits for approval on Today and shows a live dot while a run is going", async () => {
    const approval = { id: "a1", kind: "submit_application", status: "pending", campaign_id: "c1", summary: "", requested_at: "2026-11-29T09:00:00Z" };
    renderWithApi(<CommandBarProvider><RegisterNav local={false} /></CommandBarProvider>, signedIn([approval, { ...approval, id: "a2" }], [{ id: "r1", status: "running" }]));
    const nav = within(screen.getByRole("navigation", { name: "Main" }));
    expect(await nav.findByRole("link", { name: /^Today\s*2\s*waiting for you$/ })).toHaveAttribute("href", "/app/today");
    expect(await nav.findByRole("link", { name: /^Agent runs\s*, one is running$/ })).toHaveAttribute("href", "/control/runs");
  });

  it("opens the command bar from Search, and from Cmd+K or Ctrl+K anywhere", async () => {
    const user = userEvent.setup();
    let slot: ReturnType<typeof useCommandBar> | undefined;
    function Probe() {
      slot = useCommandBar();
      return null;
    }
    renderWithApi(
      <CommandBarProvider>
        <RegisterNav local={false} />
        <Probe />
      </CommandBarProvider>,
      signedIn(),
    );
    await user.click(await screen.findByRole("button", { name: /Search/ }));
    expect(slot?.isOpen).toBe(true);
    await user.keyboard("{Meta>}k{/Meta}");
    expect(slot?.isOpen).toBe(false);
    await user.keyboard("{Control>}k{/Control}");
    expect(slot?.isOpen).toBe(true);
  });

  it("puts Today, Applications, Jobs and Record in the phone's tab bar", async () => {
    renderWithApi(<CommandBarProvider><RegisterNav local={false} /></CommandBarProvider>, signedIn());
    const tabs = within(await screen.findByRole("navigation", { name: "Sections" }));
    expect(tabs.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["/app/today", "/app/campaigns", "/jobs", "/app/record"]);
  });

  it("shows no search and no tab bar to someone signed out", async () => {
    renderWithApi(<CommandBarProvider><RegisterNav local={false} /></CommandBarProvider>, signedOut);
    await screen.findByRole("link", { name: "Jobs" });
    expect(screen.queryByRole("button", { name: /Search/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Sections" })).not.toBeInTheDocument();
  });

  it("starts with a skip link to the main content", () => {
    renderWithApi(<CommandBarProvider><SiteHeader /></CommandBarProvider>, signedOut);
    expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveAttribute("href", "#main");
  });
});

describe("SiteFooter", () => {
  it("says the project is independent and not affiliated", () => {
    render(<SiteFooter />);
    expect(screen.getByRole("contentinfo")).toHaveTextContent(INDEPENDENCE_STATEMENT);
  });
});

describe("home page", () => {
  it("links to the job search and the trust page", async () => {
    render(await Home());
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Search open jobs" })).toHaveAttribute("href", "/jobs");
    expect(screen.getByRole("link", { name: "See where your data goes" })).toHaveAttribute("href", "/trust");
  });

  it("lists only what works today, each with a text status", async () => {
    render(await Home());
    const today = screen.getByRole("region", { name: "What works today" });
    expect(within(today).getAllByText("Working")).toHaveLength(4);
    expect(today).toHaveTextContent("planned and not built yet");
  });

  it("shows no figure at all: a number on this page would have to come from a recorded measurement", async () => {
    const { container } = render(await Home());
    expect(container.textContent).not.toMatch(/\d/);
  });
});
