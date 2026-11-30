import type { ThinkingSegment, ToolLog, Turn } from "./chat-module/events";

/**
 * The activity rows of an answer ("Thought", one row per tool), kept in this browser. The API stores an answer's text but
 * not the tool rows, so a chat read back from it (after a reload, or coming back to the page) would show the answers
 * alone. Each row is a label and a few words ("5 matches, 5 jobs"), never what the tool read. Best effort: with no
 * storage the rows simply are not shown on reload.
 */
const KEY = "scoutwell.agent.activity";
const KEEP = 200; // the newest answers

type Saved = { thinking: ThinkingSegment[]; tools: ToolLog[]; ms: number | null };

function read(): Record<string, Saved> {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
    return typeof stored === "object" && stored !== null && !Array.isArray(stored) ? (stored as Record<string, Saved>) : {};
  } catch {
    return {};
  }
}

/** The stored message an answer turn is, from the card the adapter puts first in every reply. */
export function messageIdOf(turn: Turn): string | null {
  const card = turn.cards.find((item) => item.card_type === "message");
  const id = (card?.content as { id?: unknown } | undefined)?.id;
  return typeof id === "string" ? id : null;
}

/** Keep a finished answer's rows. A turn with none, or one still streaming, is left alone. */
export function saveActivity(messageId: string, turn: Turn) {
  if (turn.status === "streaming" || (turn.tools.length === 0 && turn.thinking_segments.length === 0)) return;
  try {
    const all = read();
    delete all[messageId];
    all[messageId] = { thinking: turn.thinking_segments, tools: turn.tools, ms: turn.thinking_duration_ms };
    const kept = Object.entries(all).slice(-KEEP);
    window.localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(kept)));
  } catch {
    // storage full or blocked: the rows are not kept
  }
}

/** The rows kept for a stored answer, put back on its turn above the text. */
export function withActivity(messageId: string, turn: Turn): Turn {
  const saved = read()[messageId];
  if (saved === undefined || !Array.isArray(saved.tools) || !Array.isArray(saved.thinking)) return turn;
  const order = Math.max(0, ...saved.thinking.map((item) => item.order), ...saved.tools.map((item) => item.order));
  return {
    ...turn,
    thinking_segments: saved.thinking.map((item) => ({ ...item, position: 0 })),
    tools: saved.tools.map((item) => ({ ...item, position: 0 })),
    thinking_duration_ms: saved.ms,
    _order: Math.max(turn._order, order),
  };
}
