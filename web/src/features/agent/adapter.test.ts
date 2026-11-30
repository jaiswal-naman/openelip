import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { describe, expect, it, vi } from "vitest";
import { createApi } from "@/lib/api/client";
import { fail, fakeFetch, ok } from "@/test/render";
import { type AliasTable, createAgentReply, type OpenStream, toMarkdown, Translator } from "./adapter";
import type { ChatEvent } from "./chat-module/events";

const DECISION = "6f1c2d3e-4a5b-4c6d-8e7f-90a1b2c3d4e5";
const known = (): AliasTable =>
  new Map([
    ["d1", { kind: "decision", id: DECISION }],
    ["j2", { kind: "job", id: "42" }],
    ["f5", { kind: "fact", id: "f-uuid" }],
  ]);

/** Run Scoutwell's events through a translator and collect what the module would receive. */
function translate(events: [string, Record<string, unknown>][], aliases = known()): ChatEvent[] {
  const translator = new Translator(aliases);
  return events.flatMap(([name, data]) => translator.handle(name, data));
}

const answer = (events: ChatEvent[]) => events.filter((e) => e.type === "message_chunk").map((e) => e.content).join("");

describe("toMarkdown", () => {
  it("turns a known marker into a link to its page, labelled like the chips", () => {
    expect(toMarkdown("See [[d1]], [[j2]] and [[f5]].", known()).text).toBe(
      `See [Decision 1](/app/matches/${DECISION}), [Job 2](/jobs/42) and [Record 5](/app/record).`,
    );
  });

  it("leaves an unknown alias as plain text and says so", () => {
    const converted = toMarkdown("Ruled out by [[d9]].", known());
    expect(converted.text).toBe("Ruled out by \\[\\[d9\\]\\].");
    expect(converted.unknown).toBe(true);
  });

  it("lets nothing the model wrote become a link or an image, once drawn as Markdown", () => {
    const text = toMarkdown("![x](https://evil.test/p.png) [a](https://evil.test) <https://evil.test> https://evil.test www.evil.test a@evil.test <img src=x>", known()).text;
    const html = renderToStaticMarkup(createElement(ReactMarkdown, { remarkPlugins: [remarkGfm] }, text));
    expect(html).not.toMatch(/<a[ >]/);
    expect(html).not.toMatch(/<img/);
    expect(html).toContain("<code>https://evil.test</code>"); // the address is still there, as code
    // and a link made by the adapter is the one link
    const linked = toMarkdown("See [[d1]] and www.evil.test", known()).text;
    expect(renderToStaticMarkup(createElement(ReactMarkdown, { remarkPlugins: [remarkGfm] }, linked)).match(/<a /g)).toHaveLength(1);
  });
});

describe("Translator", () => {
  it("opens with the one honest thought, then a row per tool: its label, then a short summary of what came back", () => {
    const out = translate([
      ["message.start", { message_id: "m1", session_id: "s1" }],
      ["tool.start", { call_id: "call_1", tool: "list_matches" }],
      [
        "tool.result",
        { call_id: "call_1", tool: "list_matches", refs: { decision_ids: ["a", "b", "c", "d", "e"], job_ids: [1, 2, 3, 4, 5] }, aliases: {} },
      ],
      ["tool.start", { call_id: "call_2", tool: "no_such_tool" }],
    ]);
    expect(out[0]).toEqual({ type: "thinking", content: "Deciding what to look up." });
    expect(out[1]).toEqual({
      type: "tool_call",
      tool_name: "list_matches",
      status: "starting",
      execution_id: "call_1",
      metadata: { thought: "Looking at your matches", app_name: "Scoutwell" },
    });
    expect(out[2]).toEqual({ type: "tool_result", tool_name: "list_matches", execution_id: "call_1", status: "complete", result: "5 matches, 5 jobs" });
    expect(out[3]).toMatchObject({ execution_id: "call_2", metadata: { thought: "no_such_tool" } }); // an unknown tool is named as it is
  });

  it("says Done for a tool that referred to nothing, and counts one thing in the singular", () => {
    const out = translate([
      ["tool.result", { call_id: "c1", tool: "get_record", refs: {} }],
      ["tool.result", { call_id: "c2", tool: "get_job", refs: { job_ids: [7] } }],
    ]);
    expect(out.map((e) => e.result)).toEqual(["Done", "1 job"]);
  });

  it("writes the answer after the tools with a single 'Writing the answer.' step, and none when no tool ran", () => {
    const withTools = translate([
      ["tool.start", { call_id: "c1", tool: "get_record" }],
      ["text.delta", { text: "Hello there. " }],
      ["text.delta", { text: "More text. " }],
    ]);
    const thoughts = withTools.filter((e) => e.type === "thinking").map((e) => e.content);
    expect(thoughts).toEqual(["\n", "Writing the answer."]);
    expect(withTools.findIndex((e) => e.type === "thinking")).toBeLessThan(withTools.findIndex((e) => e.type === "message_chunk"));
    expect(translate([["text.delta", { text: "Just words. " }]]).some((e) => e.type === "thinking")).toBe(false);
  });

  it("converts a citation marker split across two deltas", () => {
    const out = translate([
      ["text.delta", { text: "It fits, see [[d" }],
      ["text.delta", { text: "1]] for why. " }],
      ["message.end", { finish_reason: "complete" }],
    ]);
    expect(answer(out)).toBe(`It fits, see [Decision 1](/app/matches/${DECISION}) for why. `);
    expect(answer(out)).not.toContain("[[");
  });

  it("holds back the last word until it is whole, and sends it at the end", () => {
    const translator = new Translator(known());
    expect(translator.handle("text.delta", { text: "Hello wor" })).toEqual([{ type: "message_chunk", content: "Hello " }]);
    expect(translator.handle("text.delta", { text: "ld" })).toEqual([]);
    expect(translator.handle("message.end", { finish_reason: "complete" })).toEqual([{ type: "message_chunk", content: "world" }, { type: "complete" }]);
  });

  it("an unknown alias stays plain text", () => {
    const out = translate([
      ["text.delta", { text: "Ruled out by [[d9]]. " }],
      ["message.end", { finish_reason: "complete" }],
    ]);
    expect(answer(out)).toBe("Ruled out by \\[\\[d9\\]\\]. ");
    expect(out.some((e) => e.type === "message_replace")).toBe(false);
  });

  it("learns aliases from a tool result, so its markers link as the answer streams", () => {
    const out = translate(
      [
        ["tool.result", { call_id: "c1", tool: "search_jobs", refs: { job_ids: [11] }, aliases: { j1: { kind: "job", id: "11" } } }],
        ["text.delta", { text: "Try [[j1]] first. " }],
      ],
      new Map(),
    );
    expect(answer(out)).toBe("Try [Job 1](/jobs/11) first. ");
  });

  it("makes the answer whole when a citation arrives after the text it explains", () => {
    const out = translate(
      [
        ["text.delta", { text: "See [[d1]]. " }],
        ["citation", { alias: "d1", kind: "decision", decision_id: DECISION }],
        ["message.end", { finish_reason: "complete" }],
      ],
      new Map(),
    );
    expect(out.find((e) => e.type === "message_replace")).toEqual({ type: "message_replace", content: `See [Decision 1](/app/matches/${DECISION}). ` });
  });

  it("a snapshot replaces the text so far", () => {
    const out = translate([
      ["text.delta", { text: "partial " }],
      ["message.snapshot", { text: "the whole text so far [[j2]] ", citations: [], proposals: [] }],
    ]);
    expect(out.filter((e) => e.type === "message_replace")).toEqual([{ type: "message_replace", content: "the whole text so far [Job 2](/jobs/42) " }]);
  });

  it("keeps a proposal and a campaign offer as cards once each, also when a snapshot repeats them", () => {
    const proposal = { event_id: "e1", entity: "fact", operation: "set", before: null, after: { text: "Rust" }, statement: "Add Rust" };
    const offer = { job_id: 9, title: "Engineer", company_name: "Acme", campaign_id: null };
    const out = translate([
      ["proposal", proposal],
      ["campaign_proposal", offer],
      ["message.snapshot", { text: "", citations: [], proposals: [proposal], campaign_proposals: [offer] }],
    ]);
    expect(out).toEqual([
      { type: "card", card_type: "proposal", content: proposal },
      { type: "card", card_type: "campaign_proposal", content: offer },
    ]);
  });

  it("maps an error to the module's error, keeping the text so far, and does not complete after it", () => {
    const translator = new Translator(known());
    const before = translator.handle("text.delta", { text: "Half an answer" });
    const out = [...before, ...translator.handle("error", { code: "ai_disabled", is_retryable: false })];
    expect(answer(out)).toBe("Half an answer");
    expect(out.at(-1)).toEqual({ type: "error", error: "AI features are not set up on this server." });
    expect(translator.ended).toBe(true);
    expect(translator.handle("error", { code: "boom" })).toEqual([{ type: "error", error: "Something went wrong while writing this reply." }]);
  });

  it("maps message.end to complete, and a stop to the module's cancel", () => {
    expect(translate([["message.end", { finish_reason: "complete" }]])).toEqual([{ type: "complete" }]);
    expect(translate([["message.end", { finish_reason: "stopped" }]])).toEqual([{ type: "stream_cancelled" }]);
    const cut = translate([["message.end", { finish_reason: "length" }]]);
    expect(cut.map((e) => e.type)).toEqual(["message_chunk", "complete"]);
    expect(cut[0].content).toContain("reached a limit");
  });
});

// ---- fetchReply: the session, the message, the stream ---------------------------------------------------------------------

const frame = (name: string, data: unknown, id?: number) => `${id === undefined ? "" : `id: ${id}\n`}event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const sseBody = (...frames: string[]) => new Response(`retry: 3000\n\n${frames.join("")}`, { headers: { "Content-Type": "text/event-stream" } });

async function readEvents(response: Response): Promise<ChatEvent[]> {
  const text = await response.text();
  return text
    .split("\n\n")
    .filter((block) => block.startsWith("data:"))
    .map((block) => JSON.parse(block.slice(5)) as ChatEvent);
}

function setup(openStream: OpenStream, extra: Record<string, never> | Record<string, (request: Request) => Response> = {}) {
  const sent: unknown[] = [];
  const fake = fakeFetch({
    "POST /v1/chat/sessions": ok({ id: "s1", kind: "open", created_at: "2026-11-28T00:00:00Z", last_message_at: null }, 201),
    "POST /v1/chat/sessions/s1/messages": async (request: Request) => {
      sent.push(await request.json());
      return ok({ user_message_id: "u1", message_id: "m1", status: "running", stream_url: "/v1/chat/sessions/s1/messages/m1/stream" }, 202);
    },
    ...extra,
  });
  const api = createApi({ baseUrl: "http://localhost", fetch: fake.fetch });
  return { agent: createAgentReply({ api, openStream, reconnectDelayMs: 0 }), sent, calls: fake.calls };
}

const request = (message: string, chatId = "chat-1", signal = new AbortController().signal) => ({ chatId, message, history: [], signal, token: null });

describe("createAgentReply", () => {
  it("makes the session on a chat's first message only, sends the message with a key, and returns the translated stream", async () => {
    const open: OpenStream = vi.fn(async () =>
      sseBody(
        frame("message.start", { message_id: "m1", session_id: "s1" }, 1),
        frame("tool.start", { call_id: "call_1", tool: "get_record" }, 2),
        frame("tool.result", { call_id: "call_1", tool: "get_record", refs: { fact_ids: ["a", "b"] }, aliases: { f1: { kind: "fact", id: "a" } } }, 3),
        frame("text.delta", { text: "You know Rust, see [[f1]]. " }, 4),
        frame("message.end", { message_id: "m1", finish_reason: "complete" }, 5),
      ),
    );
    const { agent, sent, calls } = setup(open);
    const first = await agent.fetchReply(request("What do I know?"));
    expect(first.headers.get("Content-Type")).toBe("text/event-stream");
    const events = await readEvents(first);
    expect(events[0]).toEqual({ type: "card", card_type: "message", content: { id: "m1" } }); // which stored message this turn is
    expect(events.map((e) => e.type)).toEqual(["card", "thinking", "tool_call", "tool_result", "thinking", "thinking", "message_chunk", "complete"]);
    expect(events.find((e) => e.type === "tool_result")?.result).toBe("2 record entries");
    expect(answer(events)).toBe("You know Rust, see [Record 1](/app/record). ");
    expect(sent).toEqual([{ text: "What do I know?" }]);
    expect(open).toHaveBeenCalledWith("/v1/chat/sessions/s1/messages/m1/stream", expect.objectContaining({ lastEventId: null }));
    const post = calls.find((call) => call.url.endsWith("/messages"));
    expect(post?.headers.get("Idempotency-Key")).toBeTruthy();

    await readEvents(await agent.fetchReply(request("And now?")));
    expect(calls.filter((call) => call.url.endsWith("/v1/chat/sessions") && call.method === "POST")).toHaveLength(1);
    expect(sent).toHaveLength(2);
  });

  it("sends a chat that is already a session to that session, and a second chat to its own", async () => {
    const open: OpenStream = async () => sseBody(frame("message.end", { finish_reason: "complete" }, 1));
    const { agent, calls } = setup(open);
    agent.bind("s1", "s1");
    await readEvents(await agent.fetchReply(request("Hi", "s1")));
    expect(calls.some((call) => call.method === "POST" && new URL(call.url).pathname === "/v1/chat/sessions")).toBe(false);
    expect(agent.isBound("s1")).toBe(true);
  });

  it("knows an alias an earlier answer cited, so a later answer links it with no tool call", async () => {
    const open: OpenStream = async () => sseBody(frame("text.delta", { text: "Back to [[d1]]. " }, 1), frame("message.end", { finish_reason: "complete" }, 2));
    const { agent } = setup(open);
    agent.bind("s1", "s1");
    agent.learn("s1", [{ alias: "d1", kind: "decision", decision_id: DECISION }]);
    expect(answer(await readEvents(await agent.fetchReply(request("Again", "s1"))))).toBe(`Back to [Decision 1](/app/matches/${DECISION}). `);
  });

  it("shows a refusal as an error line with its words, not a failed fetch", async () => {
    const { agent } = setup(vi.fn(), { "POST /v1/chat/sessions": () => fail(503, "ai_disabled") });
    const events = await readEvents(await agent.fetchReply(request("Hi")));
    expect(events).toEqual([{ type: "error", error: "AI features are not set up on this server." }]);
  });

  it("reconnects with Last-Event-ID when the stream ends early, and the snapshot replaces the text", async () => {
    const open = vi
      .fn<OpenStream>()
      .mockResolvedValueOnce(sseBody(frame("text.delta", { text: "Half of it. " }, 1)))
      .mockResolvedValueOnce(sseBody(frame("message.snapshot", { text: "Half of it. And the rest. ", citations: [], proposals: [] }, 2), frame("message.end", { finish_reason: "complete" }, 3)));
    const { agent } = setup(open);
    const events = await readEvents(await agent.fetchReply(request("Hi")));
    expect(open).toHaveBeenLastCalledWith(expect.any(String), expect.objectContaining({ lastEventId: "1" }));
    expect(events.find((e) => e.type === "message_replace")?.content).toBe("Half of it. And the rest. ");
    expect(events.at(-1)).toEqual({ type: "complete" });
  });

  it("reports a stream that never reaches its end as an error", async () => {
    const open: OpenStream = async () => sseBody(frame("text.delta", { text: "Some words. " }, 1));
    const { agent } = setup(open);
    const events = await readEvents(await agent.fetchReply(request("Hi")));
    expect(events.at(-1)).toEqual({ type: "error", error: "The connection to the reply was lost." });
  });

  it("on Stop calls the stop route and fails the stream, which is how the module learns it was cancelled", async () => {
    const stop = vi.fn(() => ok({ message_id: "m1", finish_reason: null }));
    const open: OpenStream = (_url, { signal }) =>
      new Promise((_, reject) => signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError"))));
    const { agent } = setup(open, { "POST /v1/chat/sessions/s1/messages/m1/stop": stop as never });
    const controller = new AbortController();
    const response = await agent.fetchReply(request("Hi", "chat-1", controller.signal));
    const reading = response.text();
    controller.abort();
    await expect(reading).rejects.toMatchObject({ name: "AbortError" });
    await vi.waitFor(() => expect(stop).toHaveBeenCalledTimes(1));
  });
});
