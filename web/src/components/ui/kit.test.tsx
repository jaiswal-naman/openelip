import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CompanyBadge } from "./CompanyBadge";
import { Compose } from "./Compose";
import { Panel } from "./Panel";
import { QuestionChips } from "./QuestionChips";
import { Segmented } from "./Segmented";
import { StatTile, StatTiles } from "./StatTile";
import { Steps } from "./Steps";
import { useState } from "react";

describe("Panel", () => {
  it("is a region named by its title, with its link", () => {
    render(
      <Panel title="Fit across today's five" sub="Required items met, per role" action={{ href: "/app/today?view=matches", label: "All matches" }}>
        body
      </Panel>,
    );
    expect(screen.getByRole("region", { name: "Fit across today's five" })).toHaveTextContent("Required items met, per role");
    expect(screen.getByRole("link", { name: "All matches" })).toHaveAttribute("href", "/app/today?view=matches");
  });
});

describe("StatTile", () => {
  it("pairs each label with its number", () => {
    render(
      <StatTiles>
        <StatTile label="Needs you" value={2} small="decisions" />
      </StatTiles>,
    );
    expect(screen.getByRole("term")).toHaveTextContent("Needs you");
    expect(screen.getAllByRole("definition")[0]).toHaveTextContent("2");
  });
});

describe("CompanyBadge", () => {
  it("falls back to the company's initial when there is no logo", () => {
    const { container } = render(<CompanyBadge name="databricks" />);
    expect(container).toHaveTextContent("D");
    expect(container.querySelector("img")).toBeNull();
  });

  it("shows the logo from this app's origin when there is one", () => {
    const { container } = render(<CompanyBadge name="Chime" logoUrl="/v1/logos/chime.png" />);
    expect(container.querySelector("img")).toHaveAttribute("src", "/v1/logos/chime.png");
  });

  it("is named by the company when it stands alone", () => {
    render(<CompanyBadge name="Airbnb" decorative={false} />);
    expect(screen.getByRole("img", { name: "Airbnb" })).toBeInTheDocument();
  });
});

describe("Compose", () => {
  function Harness({ onSubmit }: { onSubmit: (text: string) => void }) {
    const [value, setValue] = useState("");
    return <Compose label="Ask your agent" value={value} onChange={setValue} onSubmit={onSubmit} sendLabel="Send to the agent" />;
  }

  it("sends the trimmed text with Enter or the button, and nothing when empty", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Harness onSubmit={onSubmit} />);
    await user.click(screen.getByRole("button", { name: "Send to the agent" }));
    expect(onSubmit).not.toHaveBeenCalled();
    await user.type(screen.getByRole("textbox", { name: "Ask your agent" }), "  Why not Databricks?{Enter}");
    expect(onSubmit).toHaveBeenCalledWith("Why not Databricks?");
  });

  it("keeps Shift+Enter as a new line", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Harness onSubmit={onSubmit} />);
    await user.type(screen.getByRole("textbox", { name: "Ask your agent" }), "one{Shift>}{Enter}{/Shift}two");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("textbox", { name: "Ask your agent" })).toHaveValue("one\ntwo");
  });
});

describe("QuestionChips", () => {
  it("hands back the question picked", async () => {
    const onPick = vi.fn();
    render(<QuestionChips label="Suggested questions" questions={["Why were 45 roles screened out?"]} onPick={onPick} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Why were 45 roles screened out?" }));
    expect(onPick).toHaveBeenCalledWith("Why were 45 roles screened out?");
  });
});

describe("Segmented and Steps", () => {
  it("marks the current segment for screen readers", () => {
    render(
      <Segmented
        label="Today"
        items={[
          { href: "/app/today", label: "Home", current: true },
          { href: "/app/today?view=matches", label: "Matches", count: 5 },
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: /^Matches\s*5$/ })).not.toHaveAttribute("aria-current");
  });

  it("links done steps back and marks the current step", () => {
    render(
      <Steps
        label="Setup"
        steps={[
          { label: "Model key", state: "done", href: "/setup" },
          { label: "Consent", state: "current" },
          { label: "Resume", state: "todo" },
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: /Model key/ })).toHaveAttribute("href", "/setup");
    expect(screen.getByText("Consent").closest("[aria-current]")).toHaveAttribute("aria-current", "step");
  });
});
