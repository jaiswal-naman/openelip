import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "src/styles/tokens.css"), "utf8");

/** The custom properties declared in the first block that opens with `selector`, as name → value. */
function block(selector: string): Map<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`no block for ${selector}`);
  const open = css.indexOf("{", start);
  const close = css.indexOf("}", open);
  const body = css.slice(open + 1, close).replace(/\/\*[\s\S]*?\*\//g, "");
  const tokens = new Map<string, string>();
  for (const match of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) tokens.set(match[1], match[2].trim());
  return tokens;
}

const light = block(":root");
const systemDark = block(':root:not([data-theme="light"])');
const chosenDark = block(':root[data-theme="dark"]');

describe("tokens.css", () => {
  it("keeps the two dark blocks identical: the system's dark and the chosen dark look the same", () => {
    expect(Object.fromEntries(systemDark)).toEqual(Object.fromEntries(chosenDark));
  });

  it("gives every colour the light theme sets a dark value too", () => {
    const colours = [...light].filter(([, value]) => /#|rgb|gradient/.test(value)).map(([name]) => name);
    const missing = colours.filter((name) => !chosenDark.has(name) && !["--glow-1", "--glow-2", "--glow-3"].includes(name));
    expect(missing).toEqual([]);
  });

  it("has no blue or indigo anywhere in dark (IMPLEMENTATION_BRIEF: black and silver)", () => {
    const bluish = [...chosenDark].filter(([, value]) =>
      [...value.matchAll(/#([0-9a-f]{6})\b/gi)].some(([, hex]) => {
        const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
        return b - Math.max(r, g) > 24; // blue clearly above red and green
      }),
    );
    expect(bluish).toEqual([]);
  });

  it("uses the design's light values exactly", () => {
    expect(light.get("--text")).toBe("#0b1020");
    expect(light.get("--muted")).toBe("#5b6275");
    expect(light.get("--accent")).toBe("#3d3df2");
    expect(light.get("--primary")).toBe("#0b1020");
    expect(light.get("--page-gradient")).toBe("linear-gradient(100deg, #e2e7fc 0%, #edf0fc 46%, #fafbff 100%)");
    expect(chosenDark.get("--text")).toBe("#ececee");
    expect(chosenDark.get("--primary")).toBe("#f2f2f4");
  });
});
