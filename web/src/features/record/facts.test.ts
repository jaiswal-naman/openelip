import { describe, expect, it } from "vitest";
import type { RecordFact } from "./api";
import { composition, intoColumns, latestAdded, layoutFacts, rangeLabel } from "./facts";

let counter = 0;
const fact = (kind: RecordFact["kind"], over: Partial<RecordFact> = {}): RecordFact => {
  counter += 1;
  return {
    id: `f${counter}`,
    kind,
    status: "confirmed",
    statement: `${kind} ${counter}`,
    attributes: {},
    source: "resume",
    parent_fact_id: null,
    provenance: null,
    created_at: `2026-11-2${counter % 9}T05:00:00Z`,
    ...over,
  };
};

describe("the facts layout", () => {
  const role = fact("role");
  const bullet = fact("achievement", { parent_fact_id: role.id });
  const skillA = fact("skill");
  const skillB = fact("skill");
  const loose = fact("project", { parent_fact_id: "a-role-no-longer-confirmed" });
  const school = fact("education");

  it("numbers facts in record order and puts each bullet under its role", () => {
    const { cards, skills } = layoutFacts([role, bullet, skillA, skillB, loose, school]);
    expect(cards.map((card) => [card.head.n, card.children.map((child) => child.n)])).toEqual([
      [1, [2]],
      [5, []],
      [6, []],
    ]);
    expect(skills.map((item) => item.n)).toEqual([3, 4]);
  });

  it("deals cards into the shortest column", () => {
    const { cards } = layoutFacts([role, bullet, loose, school]);
    expect(intoColumns(cards, 3).map((column) => column.length)).toEqual([1, 1, 1]);
    expect(intoColumns(cards.slice(0, 1), 3)).toHaveLength(1);
  });

  it("counts the four groups and says a range only when it has no gap", () => {
    expect(composition([role, bullet, skillA, skillB, loose, school])).toEqual({ experience: 3, skills: 2, education: 1, other: 0 });
    const { skills } = layoutFacts([role, skillA, skillB]);
    expect(rangeLabel(skills, "skills")).toBe("Records 2 to 3");
    expect(rangeLabel(layoutFacts([skillA, role, skillB]).skills, "skills")).toBe("2 skills");
    expect(rangeLabel(skills.slice(0, 1), "skills")).toBe("Record 2");
  });

  it("finds the newest fact", () => {
    expect(latestAdded([])).toBeNull();
    expect(latestAdded([fact("skill", { created_at: "2026-11-01T00:00:00Z" }), fact("skill", { created_at: "2026-11-28T00:00:00Z" })])).toBe("2026-11-28T00:00:00Z");
  });
});
