import type { components } from "@/lib/api/schema";
import { FINISH_REASON_LABELS } from "@/lib/labels";
import { withActivity } from "./activity";
import { type AgentReply, toMarkdown } from "./adapter";
import type { ChatSession } from "./chat-module/ChatScreen";
import { newAssistantTurn, type Turn } from "./chat-module/events";

type Message = components["schemas"]["MessageView"];

/** A chat with nothing said yet, as the module makes it. */
export const blankChat = (): ChatSession => ({ id: crypto.randomUUID(), title: "New chat", turns: [] });

/** The chat's name: what the person asked first, on one line. */
export function titleFrom(messages: readonly Message[]): string | null {
  const first = messages.find((message) => message.role === "user" && (message.text ?? "").trim() !== "");
  return first === undefined ? null : (first.text ?? "").replace(/\s+/g, " ").trim();
}

/** "Chat of 12 Nov": a name for a chat whose messages have not been loaded yet. UTC, so the server and the browser agree. */
export function dateTitle(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Earlier chat";
  return `Chat of ${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(date)}`;
}

/**
 * A stored transcript as the module's turns: what the person said and what the agent answered, with the answer's
 * citations as links and its record changes and campaign offers as cards. The API stores no tool rows; the rows this
 * browser kept for an answer (activity.ts) are put back above it. The citations are handed to the adapter first, since an alias can be cited
 * in one answer and defined in another.
 */
export function turnsFromTranscript(sessionId: string, messages: readonly Message[], agent: AgentReply): Turn[] {
  agent.learn(
    sessionId,
    messages.flatMap((message) => message.citations),
  );
  const aliases = agent.table(sessionId);
  const turns: Turn[] = [];
  for (const message of messages) {
    if (message.role === "tool") continue;
    const text = message.text ?? "";
    if (message.role === "user") {
      turns.push({ ...newAssistantTurn(`u-${message.id}`), role: "user", content: text, raw: text, status: "complete" });
      continue;
    }
    const reason = message.finish_reason;
    const note = reason === "length" || reason === "interrupted" ? FINISH_REASON_LABELS[reason] : "";
    const content = toMarkdown(text, aliases).text + (note === "" ? "" : `${text === "" ? "" : "\n\n"}${note}`);
    const turn: Turn = {
      ...newAssistantTurn(`a-${message.id}`),
      content: reason === "stopped" && content === "" ? "Stopped." : content,
      status: reason === "stopped" ? "cancelled" : "complete",
    };
    turn.raw = turn.content;
    const cards = [
      ...message.proposals.map((proposal) => ({ card_type: "proposal", content: { ...proposal } })),
      ...message.campaign_proposals.map((offer) => ({ card_type: "campaign_proposal", content: { ...offer } })),
    ];
    turn.cards = cards.map((card, index) => ({ ...card, position: turn.content.length, order: index + 1 }));
    turn._order = cards.length;
    turns.push(withActivity(message.id, turn));
  }
  return turns;
}
