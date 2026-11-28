/**
 * Chart colours by name, each a token in tokens.css so dark mode turns them silver and muted with no work here. Any other
 * CSS colour string passes through unchanged.
 */
export type ChartTone = "accent" | "red" | "green" | "grey" | "amber" | "violet" | "ink" | "teal" | "rose";

const TONES: Record<ChartTone, string> = {
  accent: "var(--chart-on-solid)",
  red: "var(--chart-red)",
  green: "var(--chart-green)",
  grey: "var(--chart-grey)",
  amber: "var(--chart-amber)",
  violet: "var(--chart-violet)",
  ink: "var(--chart-ink)",
  teal: "var(--chart-teal)",
  rose: "var(--chart-rose)",
};

export function toneColor(tone: ChartTone | string): string {
  return (TONES as Record<string, string>)[tone] ?? tone;
}

/** "11 required item not met, 23 weak fit": the parts of a chart's accessible name. */
export function listParts(parts: { label: string; value: number }[]): string {
  return parts.map((part) => `${part.value} ${part.label}`).join(", ");
}
