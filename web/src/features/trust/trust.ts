import type { Subprocessor } from "@/lib/api/types";

const KIND_LABELS: Record<string, string> = { model_provider: "Model provider", email: "Email host" };

/** A kind this page does not know is shown as it came. */
export const kindLabel = (kind: string) => KIND_LABELS[kind] ?? kind;

export type Sensitivity = "public" | "de-identified" | "identified" | "synthetic";

/**
 * The server's own sentence for each data class it sends (backend trust/routes.py RECEIVES), with the label the design gives
 * it. `receives` joins these sentences and the provider's retention note into one string; recognising the server's exact
 * sentences lets the page show them as separate items without guessing at anything else.
 */
export const DATA_CLASSES: { sentence: string; sensitivity: Sensitivity; tag: string }[] = [
  { sentence: "Invented test messages only.", sensitivity: "synthetic", tag: "No personal data" },
  { sentence: "Resume lines and chat messages, which can identify a person.", sensitivity: "identified", tag: "Can identify a person" },
  { sentence: "Public job text.", sensitivity: "public", tag: "Public" },
  { sentence: "Candidate facts with name, email, phone and links removed.", sensitivity: "de-identified", tag: "Contact details removed" },
];

export type ReceivesSplit = {
  /** The data classes found, in the order the server sent them. */
  classes: { sentence: string; sensitivity: Sensitivity; tag: string }[];
  /** Whatever else `receives` says (a model provider's retention note), as written; empty when nothing is left. */
  rest: string;
};

/** Split a provider's `receives` into the data classes the server names and the rest of the text, kept word for word. */
export function splitReceives(receives: string): ReceivesSplit {
  const found = DATA_CLASSES.map((item) => ({ item, at: receives.indexOf(item.sentence) }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at)
    .map(({ item }) => item);
  let rest = receives;
  for (const item of found) rest = rest.replace(item.sentence, " ");
  return { classes: found, rest: rest.replace(/\s+/g, " ").trim() };
}

/**
 * Each task code with its own description: the API sends them as task_purposes, in the order of tasks. An older server
 * without them is read the earlier way: `purpose` is the descriptions joined with spaces, and when it splits into exactly as
 * many sentences as there are tasks they pair; otherwise the codes are listed alone and the purpose is shown whole.
 */
export function pairTasks(item: Subprocessor): { code: string; text: string | null }[] {
  const own = item.task_purposes ?? [];
  if (own.length === item.tasks.length && own.length > 0) return item.tasks.map((code, index) => ({ code, text: own[index] }));
  const sentences = item.purpose
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
  const paired = sentences.length === item.tasks.length;
  return item.tasks.map((code, index) => ({ code, text: paired ? sentences[index] : null }));
}

/** The short line on a service's arrow in the diagram and on its tab. */
export function flowLabel(item: Subprocessor): string {
  if (item.kind === "model_provider") return `${item.tasks.length} ${item.tasks.length === 1 ? "task" : "tasks"}`;
  if (item.kind === "email") return "sign-in codes";
  return kindLabel(item.kind);
}

export const serviceKey = (item: Subprocessor) => `${item.kind}:${item.name}`;
