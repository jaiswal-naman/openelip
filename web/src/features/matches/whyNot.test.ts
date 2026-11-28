import { describe, expect, it } from "vitest";
import { countWord, fitOf, sortMatches } from "./fit";
import { decisionCounts, decisionView, matchView } from "./testing";
import { mainReason, pageButtons, reasonGroups, rowsOf, screenedTotal } from "./whyNot";

describe("why not helpers", () => {
  it("adds a reason's withheld and filtered counts, leaves out shown ones, and orders the design's four first", () => {
    const counts = decisionCounts({
      outcomes: { shown: 3, introduced: 0, withheld: 4, filtered: 2 },
      reasons: [
        { outcome: "filtered", reason: "hard_constraint", count: 2 },
        { outcome: "withheld", reason: "weak_fit", count: 3 },
        { outcome: "withheld", reason: "required_not_met", count: 1 },
        { outcome: "shown", reason: "top_ranked", count: 3 },
      ],
    });
    expect(reasonGroups(counts, undefined)).toEqual([
      { reason: "required_not_met", count: 1 },
      { reason: "weak_fit", count: 3 },
      { reason: "hard_constraint", count: 2 },
    ]);
    expect(screenedTotal(counts, undefined)).toBe(6);
  });

  it("counts the rows when there are no counts, and lists a row under each reason it carries", () => {
    const both = decisionView({ outcome: "withheld", reason_codes: ["weak_fit", "required_not_met"] });
    const rows = [decisionView(), both];
    expect(reasonGroups(undefined, rows)).toEqual([
      { reason: "required_not_met", count: 1 },
      { reason: "weak_fit", count: 1 },
      { reason: "hard_constraint", count: 1 },
    ]);
    expect(rowsOf(rows, "weak_fit")).toEqual([both]);
    expect(rowsOf(rows, "all")).toEqual([both, decisionView()]);
    expect(mainReason(both)).toBe("required_not_met");
  });

  it("draws every page up to seven, and otherwise the ends and the pages beside the current one", () => {
    expect(pageButtons(3, 0)).toEqual([0, 1, 2]);
    expect(pageButtons(12, 5)).toEqual([0, "gap", 4, 5, 6, "gap", 11]);
    expect(pageButtons(12, 0)).toEqual([0, 1, "gap", 11]);
  });
});

describe("fit helpers", () => {
  it("counts required items met, never partly met or preferred, and sorts by fit with ties kept in rank order", () => {
    const full = matchView({ rank_position: 2 });
    const none = matchView({ rank_position: 1, evidence: [] });
    expect(fitOf(full)).toEqual({ met: 2, total: 2 });
    expect(sortMatches([full, none], "rank").map((m) => m.rank_position)).toEqual([1, 2]);
    expect(sortMatches([none, full], "fit").map((m) => m.rank_position)).toEqual([2, 1]);
    expect(countWord(5)).toBe("five");
    expect(countWord(12)).toBe("12");
  });
});
