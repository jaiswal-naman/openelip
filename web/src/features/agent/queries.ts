import { queryOptions } from "@tanstack/react-query";
import type { Api } from "@/lib/api/client";
import { unwrap } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

export type Message = components["schemas"]["MessageView"];

/** A chat the person had before: its id, when it last moved, and its messages when they were fetched with the list. */
export type PastSession = { id: string; at: string; messages: Message[] | null };

/** The newest chats come with their messages (a chat is named after its first one); older ones load when opened. */
// Eight: the screen waits for these before it draws, and each is one request; the list is folded under "Earlier chats",
// so an older chat is named by its date until it is opened.
const WITH_MESSAGES = 8;

export const transcript = (api: Api, sessionId: string, signal?: AbortSignal) =>
  unwrap(api.GET("/v1/chat/sessions/{session_id}/messages", { params: { path: { session_id: sessionId } }, signal }));

/**
 * The person's earlier chats, newest first. A session with no message is left out. One transcript that cannot be read does
 * not fail the list: that chat loads when it is opened. Read once per visit to the page.
 */
export function pastSessionsQuery(api: Api) {
  return queryOptions({
    queryKey: ["agent", "past-sessions"],
    staleTime: 0,
    refetchOnMount: "always", // a visit starts from the chats as they are now, not as an earlier visit left them
    refetchOnWindowFocus: false, // and nothing changes the list under an open chat
    queryFn: async ({ signal }): Promise<PastSession[]> => {
      const sessions = (await unwrap(api.GET("/v1/chat/sessions", { signal }))).filter((session) => session.last_message_at !== null);
      return Promise.all(
        sessions.map(async (session, index) => ({
          id: session.id,
          at: session.last_message_at ?? session.created_at,
          messages: index < WITH_MESSAGES ? await transcript(api, session.id, signal).catch(() => null) : null,
        })),
      );
    },
  });
}
