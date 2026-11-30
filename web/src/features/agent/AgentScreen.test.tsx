import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { decisionView, todayMatches } from "@/features/matches/testing";
import { ok, renderWithApi } from "@/test/render";
import { AgentScreen } from "./AgentScreen";

const DECISION = "6f1c2d3e-4a5b-4c6d-8e7f-90a1b2c3d4e5";
const frame = (name: string, data: unknown, id: number) => `id: ${id}\nevent: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const sse = (...frames: string[]) => new Response(`retry: 3000\n\n${frames.join("")}`, { headers: { "Content-Type": "text/event-stream" } });

const session = (id: string, at: string | null) => ({ id, kind: "open", created_at: "2026-11-01T00:00:00Z", last_message_at: at });
const message = (over: Record<string, unknown>) => ({
  id: "x",
  role: "user",
  text: "",
  tool_name: null,
  citations: [],
  proposals: [],
  campaign_proposals: [],
  finish_reason: null,
  created_at: "2026-11-01T00:00:00Z",
  ...over,
});

const sendRoutes = {
  "POST /v1/chat/sessions": ok(session("s-new", null), 201),
  "POST /v1/chat/sessions/s-new/messages": ok({ user_message_id: "u1", message_id: "m1", status: "running", stream_url: "/v1/chat/sessions/s-new/messages/m1/stream" }, 202),
};

const BOX = "Your message";
type User = ReturnType<typeof userEvent.setup>;
/** Types a question in the prompt box and sends it with Enter. */
async function ask(user: User, text: string) {
  await user.type(await screen.findByRole("textbox", { name: BOX }), `${text}{Enter}`);
}
/** Opens the list of earlier chats behind its button. */
async function openList(user: User) {
  await user.click(await screen.findByRole("button", { name: /^Earlier chats/ }));
}
const listed = () => Array.from(document.querySelectorAll(".sessions .session")).map((item) => item.textContent);

beforeEach(() => {
  // scrollTop is set on every change of the thread; jsdom has no layout, which is fine
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

describe("AgentScreen", () => {
  it("opens with the page head, the empty state, what the agent reads, suggested questions and a labelled prompt box", async () => {
    renderWithApi(<AgentScreen />, { "GET /v1/chat/sessions": ok([]) });
    expect(await screen.findByRole("heading", { level: 2, name: "Ask about your search" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Your agent, with sources." })).toBeInTheDocument();
    expect(screen.getByText("Ask the agent")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back to Today/ })).toHaveAttribute("href", "/app/today");
    expect(screen.getByText(/reads your record, your matches, your applications and the job index, and cites what it used/)).toBeInTheDocument();
    const scope = screen.getByRole("list", { name: "What the agent can read" });
    expect(within(scope).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Your record", "Your matches", "Your applications", "Open jobs"]);
    // today could not be read: the starters are offered instead
    const chips = within(screen.getByRole("list", { name: "Suggested questions" })).getAllByRole("button");
    expect(chips.map((chip) => chip.textContent)).toEqual(["Which of my matches fits my experience best, and why?", "What is missing from my record for my top match?"]);
    expect(screen.getByRole("textbox", { name: BOX })).toHaveAttribute("placeholder", "Ask a follow-up about your matches, applications or record…");
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    expect(screen.getAllByRole("button", { name: "New chat" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /^Earlier chats/ })).not.toBeInTheDocument(); // an empty chat is not listed
    expect(screen.getByRole("log", { name: "Conversation" })).toBeInTheDocument();
  });

  it("builds the suggested questions from today, and a pick fills the box without sending", async () => {
    const user = userEvent.setup();
    const held = [1, 2, 3].map((id) => decisionView({ decision_id: `d${id}`, outcome: "withheld", reason_codes: ["weak_fit"], constraint: null, job: { ...decisionView().job, id } }));
    const { calls } = renderWithApi(<AgentScreen />, {
      "GET /v1/chat/sessions": ok([]),
      "GET /v1/matches": ok(todayMatches({ local_date: "2026-11-28", run: { ...todayMatches().run!, filtered: 0 } })),
      "GET /v1/decisions": ok(held),
    });
    const chip = await screen.findByRole("button", { name: "Why were 3 roles screened out?" });
    await user.click(chip);
    expect(screen.getByRole("textbox", { name: BOX })).toHaveValue("Why were 3 roles screened out?");
    expect(calls.some((call) => call.method === "POST")).toBe(false);
  });

  it("still opens, with a new chat, when the list of earlier chats cannot be read", async () => {
    renderWithApi(<AgentScreen />, { "GET /v1/chat/sessions": new Response("nope", { status: 502 }) });
    expect(await screen.findByRole("heading", { level: 2, name: "Ask about your search" })).toBeInTheDocument();
  });

  it("sends a question, shows each tool as a row, the answer with a link to the match, and keeps the proposal under it", async () => {
    const user = userEvent.setup();
    const confirm = vi.fn(() => ok({ entity: "fact", entity_id: "f1", record_version: 3 }));
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        sse(
          frame("message.start", { message_id: "m1", session_id: "s-new" }, 1),
          frame("tool.start", { call_id: "call_1", tool: "list_matches" }, 2),
          frame("tool.result", { call_id: "call_1", tool: "list_matches", refs: { decision_ids: [DECISION] }, aliases: { d1: { kind: "decision", id: DECISION } } }, 3),
          frame("proposal", { event_id: "e1", entity: "fact", operation: "set", before: null, after: { statement: "Rust" }, statement: "Add the skill Rust" }, 4),
          frame("text.delta", { text: "Your best match is [[d1]]. " }, 5),
          frame("text.delta", { text: "It fits your Rust work." }, 6),
          frame("citation", { alias: "d1", kind: "decision", decision_id: DECISION }, 7),
          frame("message.end", { message_id: "m1", finish_reason: "complete" }, 8),
        ),
      ),
    );
    const { calls } = renderWithApi(<AgentScreen />, { "GET /v1/chat/sessions": ok([]), ...sendRoutes, "POST /v1/me/events/e1/confirm": confirm });
    await ask(user, "Which of my matches fits my experience best, and why?");

    expect(await screen.findByText("Looking at your matches")).toBeInTheDocument();
    const link = await screen.findByRole("link", { name: "Source: Decision 1" });
    expect(link).toHaveAttribute("href", `/app/matches/${DECISION}`);
    const answer = screen.getByRole("article", { name: "Agent answer" });
    expect(within(answer).getByText("answered from your matches")).toBeInTheDocument();
    // the Sources row lists each cited thing once
    expect(within(answer).getByRole("link", { name: "Decision 1" })).toHaveAttribute("href", `/app/matches/${DECISION}`);
    expect(screen.getByText(/It fits your Rust work\./)).toBeInTheDocument();
    expect(screen.getByText("Which of my matches fits my experience best, and why?", { selector: ".user" })).toBeInTheDocument();
    expect(calls.filter((call) => call.method === "POST" && new URL(call.url).pathname === "/v1/chat/sessions")).toHaveLength(1);
    // the empty state is gone, the chat is named after its first message
    expect(screen.queryByRole("heading", { name: "Ask about your search" })).not.toBeInTheDocument();
    expect(screen.getAllByText("Which of my matches fits my experience best, and why?").length).toBeGreaterThan(1);

    const card = await screen.findByRole("region", { name: "Suggested change to your record" });
    expect(card).toHaveTextContent("Add the skill Rust");
    expect(confirm).not.toHaveBeenCalled();
    await user.click(within(card).getByRole("button", { name: "Confirm" }));
    expect(await within(card).findByText("Confirmed")).toBeInTheDocument();
    expect(confirm).toHaveBeenCalledTimes(1);
  });

  it("sends a question handed over in the address once (from the command bar), and drops it from the address", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => sse(frame("message.start", { message_id: "m1", session_id: "s-new" }, 1), frame("text.delta", { text: "Here it is." }, 2), frame("message.end", { message_id: "m1", finish_reason: "complete" }, 3))));
    window.history.replaceState(null, "", "/app/agent?q=Which%20match%20fits%20best%3F");
    const { calls } = renderWithApi(<AgentScreen />, { "GET /v1/chat/sessions": ok([]), ...sendRoutes });
    expect(await screen.findByText("Which match fits best?", { selector: ".user" })).toBeInTheDocument();
    expect(await screen.findByText(/Here it is\./)).toBeInTheDocument();
    expect(window.location.search).toBe("");
    expect(calls.filter((call) => call.method === "POST" && new URL(call.url).pathname === "/v1/chat/sessions/s-new/messages")).toHaveLength(1);
    window.history.replaceState(null, "", "/");
  });

  it("lists no empty chat next to the real one after a question, and New chat reuses the empty one", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("fetch", vi.fn(async () => sse(frame("text.delta", { text: "An answer. " }, 1), frame("message.end", { finish_reason: "complete" }, 2))));
    renderWithApi(<AgentScreen />, { "GET /v1/chat/sessions": ok([]), ...sendRoutes });
    await ask(user, "Find remote backend jobs in India");
    await screen.findByText(/An answer\./);
    expect(listed()).toEqual(["Find remote backend jobs in India"]);

    await user.click(screen.getByRole("button", { name: "New chat" }));
    expect(await screen.findByRole("heading", { level: 2, name: "Ask about your search" })).toBeInTheDocument();
    expect(listed()).toEqual(["Find remote backend jobs in India"]); // the empty chat is not listed
    await user.click(screen.getByRole("button", { name: "New chat" }));
    await openList(user);
    await user.click(screen.getByRole("button", { name: "Find remote backend jobs in India" })); // back to the real chat
    expect(screen.queryByRole("button", { name: "Find remote backend jobs in India" })).not.toBeInTheDocument(); // the list closed
    await user.click(screen.getByRole("button", { name: "New chat" }));
    expect(listed()).toEqual(["Find remote backend jobs in India"]); // and was reused, not added to
  });

  it("keeps an answer's activity rows for the next visit, since the API stores only the text", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        sse(
          frame("message.start", { message_id: "m1", session_id: "s-new" }, 1),
          frame("tool.start", { call_id: "call_1", tool: "get_record" }, 2),
          frame("tool.result", { call_id: "call_1", tool: "get_record", refs: { fact_ids: ["a", "b"] }, aliases: {} }, 3),
          frame("text.delta", { text: "You know Rust. " }, 4),
          frame("message.end", { message_id: "m1", finish_reason: "complete" }, 5),
        ),
      ),
    );
    const first = renderWithApi(<AgentScreen />, { "GET /v1/chat/sessions": ok([]), ...sendRoutes });
    await ask(user, "Find remote backend jobs in India");
    await screen.findByText(/You know Rust\./);
    expect(screen.getByText("Reading your record")).toBeInTheDocument();
    await waitFor(() => expect(window.localStorage.getItem("scoutwell.agent.activity")).toContain("Reading your record"));
    first.unmount();

    // the next visit: the chat comes back from the API as text only
    renderWithApi(<AgentScreen />, {
      "GET /v1/chat/sessions": ok([session("s-new", "2026-11-28T10:00:00Z")]),
      "GET /v1/chat/sessions/s-new/messages": ok([
        message({ id: "u1", role: "user", text: "Find remote backend jobs in India" }),
        message({ id: "m1", role: "assistant", text: "You know Rust.", finish_reason: "complete" }),
      ]),
    });
    await openList(user);
    await user.click(screen.getByRole("button", { name: "Find remote backend jobs in India" }));
    expect(await screen.findByText("You know Rust.")).toBeInTheDocument();
    const row = screen.getByRole("button", { name: /Reading your record/ });
    await user.click(row);
    expect(screen.getByText("2 record entries")).toBeInTheDocument(); // expandable, with what it brought back
  });

  it("Stop ends the turn as stopped and calls the stop route", async () => {
    const user = userEvent.setup();
    const stop = vi.fn(() => ok({ message_id: "m1", finish_reason: null }));
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise<Response>((_, reject) => init.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")))),
      ),
    );
    renderWithApi(<AgentScreen />, { "GET /v1/chat/sessions": ok([]), ...sendRoutes, "POST /v1/chat/sessions/s-new/messages/m1/stop": stop });
    await ask(user, "Find remote backend jobs in India");
    await user.click(await screen.findByRole("button", { name: "Stop" }));
    expect(await screen.findByText("Stopped.")).toBeInTheDocument();
    await waitFor(() => expect(stop).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("button", { name: "Send" })).toBeInTheDocument();
  });

  it("says why a message could not be sent, with Try again", async () => {
    const user = userEvent.setup();
    renderWithApi(<AgentScreen />, {
      "GET /v1/chat/sessions": ok([]),
      "POST /v1/chat/sessions": Response.json({ success: false, data: null, error: { code: "ai_disabled", message: "m", details: {} }, meta: { request_id: "r" } }, { status: 503 }),
    });
    await ask(user, "Hello");
    expect(await screen.findByText(/AI features are not set up on this server\./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Try again/ })).toBeInTheDocument();
  });

  it("lists earlier chats named after their first message, opens one with its answers as text and links, and goes on in the same session", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("fetch", vi.fn(async () => sse(frame("text.delta", { text: "More on [[d1]]. " }, 1), frame("message.end", { finish_reason: "complete" }, 2))));
    const posted: unknown[] = [];
    renderWithApi(<AgentScreen />, {
      "GET /v1/chat/sessions": ok([session("s-old", "2026-11-20T10:00:00Z"), session("s-empty", null)]),
      "GET /v1/chat/sessions/s-old/messages": ok([
        message({ id: "u1", role: "user", text: "Why was the Acme job ruled out?" }),
        message({ id: "t1", role: "tool", tool_name: "explain_block", text: null }),
        message({
          id: "a1",
          role: "assistant",
          text: "Because of the salary floor, see [[d1]] and [[d7]].",
          finish_reason: "complete",
          citations: [{ alias: "d1", kind: "decision", decision_id: DECISION, job_id: null, fact_id: null, constraint_id: null }],
        }),
      ]),
      "POST /v1/chat/sessions/s-old/messages": async (request: Request) => {
        posted.push(await request.json());
        return ok({ user_message_id: "u2", message_id: "m2", status: "running", stream_url: "/v1/chat/sessions/s-old/messages/m2/stream" }, 202);
      },
    });
    await openList(user);
    expect(screen.getByRole("button", { name: /^Earlier chats/ })).toHaveAttribute("aria-expanded", "true");
    const old = screen.getByRole("button", { name: "Why was the Acme job ruled out?" });
    expect(screen.queryByRole("button", { name: /Chat of/ })).not.toBeInTheDocument(); // the session with no message is not listed
    await user.click(old);

    expect(await screen.findByRole("link", { name: "Source: Decision 1" })).toHaveAttribute("href", `/app/matches/${DECISION}`);
    expect(screen.getByText(/Because of the salary floor/)).toHaveTextContent("[[d7]]"); // an unknown alias stays text
    expect(screen.queryByText("Looking at your matches")).not.toBeInTheDocument(); // tool rows are not stored

    await ask(user, "And the others?");
    await waitFor(() => expect(posted).toEqual([{ text: "And the others?" }]));
    expect((await screen.findAllByRole("link", { name: "Source: Decision 1" })).length).toBe(2); // the alias is known from the earlier answer
  });

  it("loads an older chat's messages when it is opened", async () => {
    const user = userEvent.setup();
    const sessions = Array.from({ length: 22 }, (_, index) => session(`s${index}`, `2026-11-${String(28 - index).padStart(2, "0")}T10:00:00Z`));
    const routes: Record<string, Response> = {};
    sessions.slice(0, 20).forEach((item, index) => {
      routes[`GET /v1/chat/sessions/${item.id}/messages`] = ok([message({ id: `u${index}`, role: "user", text: `Question ${index}` })]);
    });
    routes["GET /v1/chat/sessions/s21/messages"] = ok([message({ id: "u21", role: "user", text: "The oldest question" }), message({ id: "a21", role: "assistant", text: "The oldest answer.", finish_reason: "complete" })]);
    renderWithApi(<AgentScreen />, { "GET /v1/chat/sessions": ok(sessions), ...routes });
    await openList(user);
    await user.click(screen.getByRole("button", { name: "Chat of 7 Nov" }));
    expect(await screen.findByText("The oldest answer.")).toBeInTheDocument();
    await openList(user);
    expect(screen.getByRole("button", { name: "The oldest question" })).toHaveAttribute("aria-current", "true");
  });
});
