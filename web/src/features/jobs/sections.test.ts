import { describe, expect, it } from "vitest";
import { sectionOf, splitSections } from "./sections";

const textOf = (description: string, block: { start: number; end: number }) => Array.from(description).slice(block.start, block.end).join("");

describe("splitSections", () => {
  it("splits the posting at its own headings, and calls what comes before the first one Introduction", () => {
    const text = "Example Co makes tools.\nWhat you will do:\n- Ship features\n• Fix bugs\nYour expertise\n1. 5 years of Python";
    const sections = splitSections(text);
    expect(sections.map((section) => section.title)).toEqual(["Introduction", "What you will do", "Your expertise"]);
    expect(sections.map((section) => section.items)).toEqual([0, 2, 1]);
    expect(sections[1].blocks.map((block) => [block.kind, textOf(text, block)])).toEqual([
      ["item", "Ship features"],
      ["item", "Fix bugs"],
    ]);
    expect(textOf(text, sections[2].blocks[0])).toBe("5 years of Python");
  });

  it("counts places in code points, so the words after an emoji are cut where the API's spans put them", () => {
    const text = "About 😀\nWe use 😀 Python daily.\nThe role\nWrite Go.";
    const sections = splitSections(text);
    expect(textOf(text, sections[0].blocks[0])).toBe("We use 😀 Python daily.");
    expect(textOf(text, sections[1].blocks[0])).toBe("Write Go.");
  });

  it("keeps text with no headings, or with too many to be headings, as one section", () => {
    expect(splitSections("One sentence. Another sentence.").map((section) => section.title)).toEqual(["Job description"]);
    const lines = Array.from({ length: 30 }, (_, index) => `Line ${index}\nbody ${index}.`).join("\n");
    expect(splitSections(lines)).toHaveLength(1);
  });

  it("never takes a sentence, a list item or a lower-case line for a heading", () => {
    const text = "We are hiring.\n- Bullet point\nlowercase words\nThe end.";
    expect(splitSections(text).map((section) => section.title)).toEqual(["Job description"]);
  });

  it("has nothing to show for empty text", () => {
    expect(splitSections("   \n ")).toEqual([]);
  });
});

describe("sectionOf", () => {
  it("finds the section that holds a whole span, and none for a span across two", () => {
    const text = "About\nWe build.\nRole\nWrite Go.";
    const sections = splitSections(text);
    const at = (words: string) => {
      const start = Array.from(text.slice(0, text.indexOf(words))).length;
      return { start, end: start + Array.from(words).length };
    };
    expect(sectionOf(sections, at("Write Go"))).toBe(1);
    expect(sectionOf(sections, at("We build"))).toBe(0);
    expect(sectionOf(sections, at("build.\nRole\nWrite"))).toBe(-1);
  });
});
