import { describe, expect, it } from "vitest";
import { answeredFrom, sourcesOf } from "./sources";

describe("sourcesOf", () => {
  it("lists each cited thing once, in the order first cited, and skips brackets the model wrote (escaped)", () => {
    const text = "Fits [Decision 1](/app/matches/a) and [Record 5](/app/record). Again [Decision 1](/app/matches/a), not \\[Decision 2\\](/app/matches/b).";
    expect(sourcesOf(text)).toEqual([
      { label: "Decision 1", href: "/app/matches/a", kind: "decision" },
      { label: "Record 5", href: "/app/record", kind: "fact" },
    ]);
  });

  it("ignores links that do not point inside the app", () => {
    expect(sourcesOf("[Decision 1](https://example.test)")).toEqual([]);
  });
});

describe("answeredFrom", () => {
  it("names the kinds of thing cited in plain words", () => {
    expect(answeredFrom(sourcesOf("[Record 5](/app/record) [Decision 1](/app/matches/a) [Job 2](/jobs/2)"))).toBe(
      "answered from your record, your matches and open jobs",
    );
    expect(answeredFrom([])).toBe("no sources cited");
  });
});
