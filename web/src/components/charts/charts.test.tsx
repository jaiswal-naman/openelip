import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BarChart } from "./BarChart";
import { Donut } from "./Donut";
import { ProgressRing } from "./ProgressRing";
import { SegmentMeter } from "./SegmentMeter";
import { ShareBar } from "./ShareBar";

describe("charts", () => {
  it("a segment meter draws one cell per item, fills the met ones, and names both numbers", () => {
    const { container } = render(<SegmentMeter met={6} total={9} />);
    expect(screen.getByRole("img", { name: "6 of 9 required items met" })).toBeInTheDocument();
    expect(container.querySelectorAll("i")).toHaveLength(9);
    expect(container.querySelectorAll("i[data-on]")).toHaveLength(6);
  });

  it("a segment meter with nothing to count draws nothing rather than an invented bar", () => {
    const { container } = render(<SegmentMeter met={0} total={0} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("a donut totals its slices, leaves zero slices out and names every number", () => {
    const { container } = render(
      <Donut
        caption="screened out"
        slices={[
          { label: "required item not met", value: 11, tone: "red" },
          { label: "weak fit", value: 23, tone: "accent" },
          { label: "not scored", value: 0, tone: "grey" },
        ]}
      />,
    );
    expect(screen.getByRole("img", { name: "34 screened out: 11 required item not met, 23 weak fit" })).toBeInTheDocument();
    expect(container.querySelectorAll("circle")).toHaveLength(2);
    expect(container).toHaveTextContent("34");
  });

  it("an empty donut says 0 and draws only the track", () => {
    const { container } = render(<Donut caption="screened out" slices={[]} />);
    expect(screen.getByRole("img", { name: "0 screened out" })).toBeInTheDocument();
    expect(container.querySelectorAll("circle")).toHaveLength(1);
  });

  it("a progress ring names its value", () => {
    render(<ProgressRing value={1} total={2} label="1 of 2 steps done" />);
    expect(screen.getByRole("img", { name: "1 of 2 steps done" })).toHaveTextContent("1/2");
  });

  it("a share bar sizes each part by its share", () => {
    const { container } = render(
      <ShareBar
        label="Cost by task"
        parts={[
          { label: "matching", value: 3, tone: "accent" },
          { label: "writing", value: 1, tone: "grey" },
        ]}
      />,
    );
    expect(screen.getByRole("img", { name: "Cost by task: 3 matching, 1 writing" })).toBeInTheDocument();
    expect((container.querySelectorAll("i")[0] as HTMLElement).style.width).toBe("75%");
  });

  it("a bar chart scales to the largest value and names them all", () => {
    const { container } = render(<BarChart label="Runs per day" bars={[{ label: "Mon", value: 2 }, { label: "Tue", value: 4 }]} />);
    expect(screen.getByRole("img", { name: "Runs per day: Mon 2, Tue 4" })).toBeInTheDocument();
    expect([...container.querySelectorAll("i")].map((bar) => (bar as HTMLElement).style.height)).toEqual(["50%", "100%"]);
  });
});
