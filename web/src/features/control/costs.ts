import type { ChartTone } from "@/components/charts/tones";
import type { Costs } from "@/lib/api/types";

type Row = Costs["rows"][number];

/** The design shows the five largest tasks by name and folds the rest into one grey part. */
export const NAMED_SLICES = 5;
const SLICE_TONES: ChartTone[] = ["accent", "violet", "green", "amber", "red"];

/** "openai/gpt-6.2-sol" → "gpt-6.2-sol": the tab says the model, the table keeps the full name. */
export const shortModel = (model: string) => model.slice(model.lastIndexOf("/") + 1);

export type ModelTab = { model: string; label: string; rows: number };

/**
 * The filter tabs over the table: each model and how many rows used it. A row that used two models counts under both,
 * and the tabs only filter rows: the API has no cost per model (models[] is names only), so nothing is re-totalled by model.
 * TODO(backend): a cost split by model would need the ledger grouped by model (REDESIGN_PLAN TODO 8).
 */
export function modelTabs(rows: Row[]): ModelTab[] {
  const counts = new Map<string, number>();
  for (const row of rows) for (const model of new Set(row.models)) counts.set(model, (counts.get(model) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([model, count]) => ({ model, label: shortModel(model), rows: count }));
}

/** Every model named in the ledger, most used first, for the chips under the total. */
export const modelsOf = (rows: Row[]) => modelTabs(rows).map((tab) => tab.model);

export const sortByCost = (rows: Row[]) => [...rows].sort((a, b) => Number(b.cost_usd) - Number(a.cost_usd));

export type Slice = {
  label: string;
  cost: number;
  share: number;
  tone: ChartTone;
  /** On the folded part only: how many tasks it holds, and the largest share among them ("1% or less each"). */
  rest?: number;
  largestRest?: number;
};

/**
 * "Where the cost goes": the largest tasks by cost, each with its share of the total, and the rest folded into one part
 * that says how many tasks it holds. Empty when nothing has a cost, so no share is invented.
 */
export function costSlices(rows: Row[], totalUsd: string): Slice[] {
  const total = Number(totalUsd);
  if (!(total > 0)) return [];
  const costed = sortByCost(rows).filter((row) => Number(row.cost_usd) > 0);
  const named = costed.length <= NAMED_SLICES + 1 ? costed : costed.slice(0, NAMED_SLICES);
  const slices: Slice[] = named.map((row, index) => ({
    label: row.task ?? "Unknown",
    cost: Number(row.cost_usd),
    share: Number(row.cost_usd) / total,
    tone: SLICE_TONES[index % SLICE_TONES.length],
  }));
  const rest = costed.slice(named.length);
  if (rest.length > 0) {
    const cost = rest.reduce((sum, row) => sum + Number(row.cost_usd), 0);
    slices.push({ label: `${rest.length} smaller tasks`, cost, share: cost / total, tone: "grey", rest: rest.length, largestRest: Number(rest[0].cost_usd) / total });
  }
  return slices;
}

/**
 * The sums behind the total card, all from the rows the API gave: tokens in and out, and the average latency over every
 * call (each row's average weighted by its calls, which is the mean of all calls). Null latency when there are no calls.
 */
export function totals(rows: Row[]) {
  const calls = rows.reduce((sum, row) => sum + row.calls, 0);
  return {
    inputTokens: rows.reduce((sum, row) => sum + row.input_tokens, 0),
    outputTokens: rows.reduce((sum, row) => sum + row.output_tokens, 0),
    avgLatencyMs: calls > 0 ? rows.reduce((sum, row) => sum + row.avg_latency_ms * row.calls, 0) / calls : null,
  };
}

/** The newest month in the ledger and its share of the total, for the total card's tag and its small line. */
export function latestMonth(byMonth: Costs): { period: string; share: number | null; months: number } | null {
  const months = byMonth.rows.filter((row) => row.period !== null);
  if (months.length === 0) return null;
  const latest = months.reduce((a, b) => ((a.period ?? "") >= (b.period ?? "") ? a : b));
  const total = Number(byMonth.total_usd);
  return { period: latest.period as string, share: total > 0 ? Number(latest.cost_usd) / total : null, months: months.length };
}
