import { createSession, postMessage, stopReply } from "@/features/chat/queries";
import type { Api } from "@/lib/api/client";
import { isFailure } from "@/lib/api/errors";
import { describeFailure } from "@/lib/api/problems";
import type { components } from "@/lib/api/schema";
import { FINISH_REASON_LABELS } from "@/lib/labels";
import type { ChatEvent } from "./chat-module/events";
import type { HostReply } from "./chat-module/ChatScreen";

/**
 * The bridge between Scoutwell's chat API and the vendored chat module. The module reads `text/event-stream` events of its
 * own (thinking, message_chunk, tool_call, tool_result, card, complete, error, stream_cancelled); Scoutwell streams others
 * (message.start, tool.start, tool.result, text.delta, citation, proposal, ...). `Translator` turns one into the other,
 * `createAgentReply` is the module's `fetchReply`: it makes the Scoutwell session on a chat's first message, sends the
 * message, follows the reply's stream and hands the module a `Response` whose body is the translated events.
 */

type Data = Record<string, unknown>;
type Citation = components["schemas"]["CitationView"];

/** What an alias stands for, as the API vouched for it: a tool result's `aliases` or a citation event. */
export type Alias = { kind: string; id: string };
export type AliasTable = Map<string, Alias>;

const str = (value: unknown): string => (typeof value === "string" ? value : "");
const isRecord = (value: unknown): value is Data => typeof value === "object" && value !== null && !Array.isArray(value);

// ---- Citations: [[d1]] becomes a Markdown link to the page it stands for --------------------------------------------------

const MARKER = /\[\[([dfjc][0-9]{1,4})\]\]/g;
const KIND_LABELS: Record<string, string> = { decision: "Decision", job: "Job", fact: "Record", constraint: "Constraint" };

/** The internal page an alias points at, or null when there is none. Built only from ids the API gave, never from model text. */
function hrefFor(alias: Alias): string | null {
  if (alias.kind === "decision") return `/app/matches/${encodeURIComponent(alias.id)}`;
  if (alias.kind === "job") return `/jobs/${encodeURIComponent(alias.id)}`;
  if (alias.kind === "fact" || alias.kind === "constraint") return "/app/record";
  return null;
}

/** What a `citation` event, or a stored citation, says an alias is. */
export function aliasOf(citation: Citation | Data): [string, Alias] | null {
  const fields = citation as Data;
  const alias = str(fields.alias);
  const kind = str(fields.kind);
  const id = fields[`${kind}_id`];
  if (alias === "" || kind === "" || (typeof id !== "string" && typeof id !== "number")) return null;
  return [alias, { kind, id: String(id) }];
}

// A web address or an email address in running text: Markdown would turn it into a link, so it is shown as code instead
const ADDRESS = /((?:https?:\/\/|www\.)[^\s<>]*[^\s<>.,;:!?)"']|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)/gi;

/**
 * Text the model wrote, made safe for a Markdown renderer. Scoutwell shows a reply as plain text (nothing a model writes may
 * become a link or an image: a job posting can carry instructions), so the characters that start a link, an image, an
 * autolink or a reference are escaped, and an address is set as code, which is not linked. Emphasis, lists and code still
 * render.
 */
function escapeModelText(text: string): string {
  return text
    .split(ADDRESS)
    .map((part, index) => (index % 2 === 1 ? `\`${part.replace(/`/g, "'")}\`` : part.replace(/[[\]<>]/g, "\\$&")))
    .join("");
}

/** A reply as Markdown: each known marker a link ("Decision 1"), an unknown one plain text, the rest escaped. */
export function toMarkdown(text: string, aliases: AliasTable): { text: string; unknown: boolean } {
  let out = "";
  let last = 0;
  let unknown = false;
  for (const match of text.matchAll(MARKER)) {
    const index = match.index ?? 0;
    out += escapeModelText(text.slice(last, index));
    const found = aliases.get(match[1]);
    if (found === undefined) {
      unknown = true;
      out += escapeModelText(match[0]);
    } else {
      const label = `${KIND_LABELS[found.kind] ?? "Source"} ${match[1].slice(1)}`;
      const href = hrefFor(found);
      out += href === null ? label : `[${label}](${href})`;
    }
    last = index + match[0].length;
  }
  return { text: out + escapeModelText(text.slice(last)), unknown };
}

// ---- One reply's events ---------------------------------------------------------------------------------------------------

/** The plain-words label of each tool, shown as its row. Scoutwell streams no reasoning, so these are the only "thoughts". */
const TOOL_LABELS: Record<string, string> = {
  get_record: "Reading your record",
  list_matches: "Looking at your matches",
  get_decision: "Opening a match and its evidence",
  search_jobs: "Searching open jobs",
  get_job: "Reading a job posting",
  get_applications: "Checking your applications",
  get_campaign: "Checking your campaigns",
  get_dossier: "Reading the company dossier",
  explain_block: "Checking why something was blocked",
  propose_record_change: "Preparing a change to your record",
  propose_campaign: "Preparing a campaign",
};

const REF_NOUNS: [key: string, one: string, many: string][] = [
  ["decision_ids", "match", "matches"],
  ["job_ids", "job", "jobs"],
  ["fact_ids", "record entry", "record entries"],
  ["constraint_ids", "constraint", "constraints"],
];

/** What a tool brought back, in a few words: the number of each kind of thing it referred to. The data itself is never streamed. */
function summarize(refs: unknown): string {
  const found = isRecord(refs) ? refs : {};
  const parts = REF_NOUNS.flatMap(([key, one, many]) => {
    const ids = found[key];
    const count = Array.isArray(ids) ? ids.length : 0;
    return count === 0 ? [] : [`${count} ${count === 1 ? one : many}`];
  });
  return parts.length === 0 ? "Done" : parts.join(", ");
}

/** The words under a failed reply, from the `error` event's code (the same two as the panel). */
function errorText(code: string): string {
  return code === "ai_disabled" ? "AI features are not set up on this server." : "Something went wrong while writing this reply.";
}

const lastSpace = (text: string) => text.search(/\s\S*$/);

/**
 * Scoutwell's events of one reply in, the module's events out. Text is released up to its last space, so a marker or a URL
 * split across two deltas is whole when it is converted; what is left is released when the reply ends.
 */
export class Translator {
  private raw = "";
  private sent = 0; // how much of `raw` has been converted and sent
  private shown = ""; // what the module has been sent as the answer
  private unknown = false; // a marker was sent as plain text: a later citation may know it
  private toolsRan = false;
  private writing = false;
  private offered = new Set<string>();
  ended = false;

  constructor(private readonly aliases: AliasTable) {}

  handle(name: string, data: Data): ChatEvent[] {
    switch (name) {
      case "message.start":
        return [{ type: "thinking", content: "Deciding what to look up." }];
      case "tool.start": {
        this.toolsRan = true;
        const tool = str(data.tool);
        return [
          {
            type: "tool_call",
            tool_name: tool,
            status: "starting",
            execution_id: str(data.call_id),
            metadata: { thought: TOOL_LABELS[tool] ?? tool, app_name: "Scoutwell" },
          },
        ];
      }
      case "tool.result": {
        this.learnAliases(data.aliases);
        return [{ type: "tool_result", tool_name: str(data.tool), execution_id: str(data.call_id), status: "complete", result: summarize(data.refs) }];
      }
      case "text.delta": {
        const piece = str(data.text);
        if (piece === "") return [];
        const out = this.beforeText();
        this.raw += piece;
        const cut = lastSpace(this.raw) + 1;
        if (cut > this.sent) out.push(this.release(cut));
        return out;
      }
      case "citation": {
        const found = aliasOf(data);
        if (found !== null) this.aliases.set(found[0], found[1]);
        return [];
      }
      case "proposal":
        return this.offer("proposal", str(data.event_id), data);
      case "campaign_proposal":
        return this.offer("campaign_proposal", String(data.job_id), data);
      case "message.snapshot":
        return this.snapshot(data);
      case "error":
        this.ended = true;
        return [...this.flush(), { type: "error", error: errorText(str(data.code)) }];
      case "message.end":
        return this.end(str(data.finish_reason));
      default:
        return [];
    }
  }

  /** The stream closed with no `message.end`: what was written stays, and the reply is reported as interrupted. */
  interrupted(): ChatEvent[] {
    this.ended = true;
    return [...this.flush(), { type: "error", error: "The connection to the reply was lost." }];
  }

  private learnAliases(table: unknown) {
    if (!isRecord(table)) return;
    for (const [alias, entry] of Object.entries(table)) {
      if (isRecord(entry) && typeof entry.kind === "string" && (typeof entry.id === "string" || typeof entry.id === "number")) {
        this.aliases.set(alias, { kind: entry.kind, id: String(entry.id) });
      }
    }
  }

  /** The step the module shows before the first words, when tools ran first. It is the only "thought" after the first, and a real step. */
  private beforeText(): ChatEvent[] {
    if (this.writing) return [];
    this.writing = true;
    // The module joins thinking lines that arrive together; the newline keeps them two lines
    return this.toolsRan ? [{ type: "thinking", content: "\n" }, { type: "thinking", content: "Writing the answer." }] : [];
  }

  private release(upTo: number): ChatEvent {
    const converted = toMarkdown(this.raw.slice(this.sent, upTo), this.aliases);
    this.unknown ||= converted.unknown;
    this.sent = upTo;
    this.shown += converted.text;
    return { type: "message_chunk", content: converted.text };
  }

  /** Everything still held back, and, when a marker was sent plain that a citation has since explained, the answer made whole. */
  private flush(): ChatEvent[] {
    const out: ChatEvent[] = [];
    if (this.sent < this.raw.length) out.push(this.release(this.raw.length));
    if (this.unknown) {
      const whole = toMarkdown(this.raw, this.aliases).text;
      if (whole !== this.shown) {
        this.shown = whole;
        out.push({ type: "message_replace", content: whole });
      }
    }
    return out;
  }

  /** A reconnect begins with the text so far, whole: it replaces what the module has. */
  private snapshot(data: Data): ChatEvent[] {
    for (const citation of Array.isArray(data.citations) ? data.citations : []) {
      const found = isRecord(citation) ? aliasOf(citation) : null;
      if (found !== null) this.aliases.set(found[0], found[1]);
    }
    const out: ChatEvent[] = [];
    const text = str(data.text);
    if (text !== "" || this.shown !== "") {
      if (text !== "") out.push(...this.beforeText());
      this.raw = text;
      this.sent = Math.max(0, lastSpace(text) + 1);
      const converted = toMarkdown(text.slice(0, this.sent), this.aliases);
      this.unknown ||= converted.unknown;
      this.shown = converted.text;
      out.push({ type: "message_replace", content: converted.text });
    }
    for (const proposal of Array.isArray(data.proposals) ? data.proposals : []) {
      if (isRecord(proposal)) out.push(...this.offer("proposal", str(proposal.event_id), proposal));
    }
    for (const offer of Array.isArray(data.campaign_proposals) ? data.campaign_proposals : []) {
      if (isRecord(offer)) out.push(...this.offer("campaign_proposal", String(offer.job_id), offer));
    }
    return out;
  }

  /** A record change or a campaign offer, kept with the turn as a card the page draws under the answer. Once each. */
  private offer(kind: "proposal" | "campaign_proposal", id: string, data: Data): ChatEvent[] {
    const key = `${kind}:${id}`;
    if (this.offered.has(key)) return [];
    this.offered.add(key);
    return [{ type: "card", card_type: kind, content: data }];
  }

  private end(reason: string): ChatEvent[] {
    this.ended = true;
    const out = this.flush();
    if (reason === "stopped") return [...out, { type: "stream_cancelled" }];
    const label = reason === "length" || reason === "interrupted" ? FINISH_REASON_LABELS[reason] : "";
    if (label !== "") out.push({ type: "message_chunk", content: `\n\n${label}` });
    return [...out, { type: "complete" }];
  }
}

// ---- The stream ----------------------------------------------------------------------------------------------------------

type Frame = { id: string | null; event: string; data: string };

function parseFrame(block: string): Frame | null {
  let id: string | null = null;
  let event = "message";
  const data: string[] = [];
  for (const line of block.split("\n")) {
    if (line === "" || line.startsWith(":")) continue;
    const colon = line.indexOf(":");
    const field = colon === -1 ? line : line.slice(0, colon);
    const value = colon === -1 ? "" : line.slice(colon + 1).replace(/^ /, "");
    if (field === "id") id = value;
    else if (field === "event") event = value;
    else if (field === "data") data.push(value);
  }
  return data.length === 0 ? null : { id, event, data: data.join("\n") };
}

async function* frames(body: ReadableStream<Uint8Array>): AsyncGenerator<Frame> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
      const blocks = buffer.split("\n\n");
      buffer = blocks.pop() ?? "";
      for (const block of blocks) {
        const frame = parseFrame(block);
        if (frame !== null) yield frame;
      }
    }
  } finally {
    void reader.cancel().catch(() => undefined);
  }
}

export type OpenStream = (url: string, options: { signal: AbortSignal; lastEventId: string | null }) => Promise<Response>;

/** The browser's own fetch, with the session cookie. The URL is the relative `stream_url` the API gave. */
const openWithFetch: OpenStream = (url, { signal, lastEventId }) =>
  fetch(url, {
    credentials: "include",
    signal,
    headers: { Accept: "text/event-stream", ...(lastEventId === null ? {} : { "Last-Event-ID": lastEventId }) },
  });

const MAX_RECONNECTS = 2;
const encoder = new TextEncoder();
const sseResponse = (body: ReadableStream<Uint8Array>) => new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } });
const encode = (event: ChatEvent) => encoder.encode(`data: ${JSON.stringify(event)}\n\n`);

/** One error line as a whole reply, for a message that could not be sent. The module shows it with "Try again". */
function errorReply(message: string): Response {
  return sseResponse(
    new ReadableStream({
      start(controller) {
        controller.enqueue(encode({ type: "error", error: message }));
        controller.close();
      },
    }),
  );
}

/** What to say when a message could not be sent, in the panel's words (API.md 1.11). */
function refusal(error: unknown): string {
  if (isFailure(error, "ai_disabled")) return "AI features are not set up on this server.";
  if (isFailure(error, "consent_required")) return "Chat needs your agreement to AI processing. You can review and agree under Settings, Privacy.";
  if (isFailure(error, "conflict") && error.details.state === "reply_running") return "A reply is still being written. Wait for it to finish, or stop it.";
  if (isFailure(error, "rate_limited")) return describeFailure(error);
  return `${describeFailure(error)} Your message was not sent.`;
}

export type AgentReplyOptions = {
  api: Api;
  /** Replaced in tests; the browser's fetch otherwise. */
  openStream?: OpenStream;
  /** Time to wait before a reconnect. */
  reconnectDelayMs?: number;
};

/**
 * The module's `fetchReply` for Scoutwell, with what it remembers: which Scoutwell session each chat is, and the aliases of
 * each session (they are numbered per session, so a later answer may cite one an earlier answer's tool returned).
 */
export function createAgentReply({ api, openStream = openWithFetch, reconnectDelayMs = 1000 }: AgentReplyOptions) {
  const sessionOf = new Map<string, string>(); // chat id -> session id
  const tables = new Map<string, AliasTable>(); // session id -> aliases

  const table = (sessionId: string): AliasTable => {
    let found = tables.get(sessionId);
    if (found === undefined) {
      found = new Map();
      tables.set(sessionId, found);
    }
    return found;
  };

  /** A chat that already is an Scoutwell session (one loaded from the list), so its next message goes there. */
  function bind(chatId: string, sessionId: string) {
    sessionOf.set(chatId, sessionId);
  }

  /** Aliases a stored reply cited, so a link in a later answer to the same thing is known before its own citation arrives. */
  function learn(sessionId: string, citations: readonly Citation[]) {
    for (const citation of citations) {
      const found = aliasOf(citation);
      if (found !== null) table(sessionId).set(found[0], found[1]);
    }
  }

  /** Whether a session is already open as a chat of this page (a new chat's session must not be listed twice). */
  const isBound = (sessionId: string) => [...sessionOf.values()].includes(sessionId);

  const fetchReply: HostReply = async ({ chatId, message, signal }) => {
    let sessionId = sessionOf.get(chatId);
    let accepted: Awaited<ReturnType<typeof postMessage>>;
    try {
      if (sessionId === undefined) {
        sessionId = (await createSession(api)).id;
        sessionOf.set(chatId, sessionId);
      }
      accepted = await postMessage(api, sessionId, message, null);
    } catch (error) {
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      return errorReply(refusal(error));
    }
    const session = sessionId;
    const stop = () => void stopReply(api, session, accepted.message_id).catch(() => undefined);
    if (signal.aborted) {
      stop();
      throw new DOMException("Aborted", "AbortError");
    }

    const translator = new Translator(table(session));
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        const emit = (events: ChatEvent[]) => events.forEach((event) => controller.enqueue(encode(event)));
        // Which stored message this turn is, kept with the turn (the module does not draw it): see activity.ts
        emit([{ type: "card", card_type: "message", content: { id: accepted.message_id } }]);
        // Stop: tell the API, and fail the stream, which is how the module learns the person pressed Stop
        const onAbort = () => {
          stop();
          controller.error(new DOMException("Aborted", "AbortError"));
        };
        signal.addEventListener("abort", onAbort, { once: true });

        void (async () => {
          let lastEventId: string | null = null;
          for (let attempt = 0; !translator.ended; attempt += 1) {
            if (attempt > MAX_RECONNECTS) {
              emit(translator.interrupted());
              break;
            }
            if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, reconnectDelayMs));
            if (signal.aborted) return;
            try {
              const response = await openStream(accepted.stream_url, { signal, lastEventId });
              if (!response.ok || response.body === null) continue;
              for await (const frame of frames(response.body)) {
                if (frame.id !== null) lastEventId = frame.id;
                let data: unknown;
                try {
                  data = JSON.parse(frame.data);
                } catch {
                  continue;
                }
                emit(translator.handle(frame.event, isRecord(data) ? data : {}));
                if (translator.ended) break;
              }
            } catch {
              if (signal.aborted) return; // the abort handler has failed the stream
            }
          }
          signal.removeEventListener("abort", onAbort);
          if (!signal.aborted) controller.close();
        })().catch(() => undefined); // the stream was failed by an abort while this was writing to it
      },
    });
    return sseResponse(body);
  };

  return { fetchReply, bind, learn, isBound, table };
}

export type AgentReply = ReturnType<typeof createAgentReply>;
