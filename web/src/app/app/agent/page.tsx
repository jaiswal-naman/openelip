import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { meQuery } from "@/features/auth/queries";
import { AgentScreen } from "@/features/agent/AgentScreen";
import { serverApi } from "@/lib/api/server";
import { makeQueryClient } from "@/lib/query";

export const metadata: Metadata = { title: "Agent" };

/**
 * No session cookie, or one the API no longer knows, goes to sign in and comes back here. If the API cannot answer at all,
 * the page is shown: earlier chats are read by the browser, and a failure there leaves a new chat. The screen fills the
 * page's height beside the sidebar, so it has no `container`.
 */
export default async function AgentRoute() {
  const queryClient = makeQueryClient();
  const api = await serverApi();
  const me = await queryClient.fetchQuery(meQuery(api)).catch(() => undefined);
  if (me === null) redirect(`/sign-in?next=${encodeURIComponent("/app/agent")}`);
  return <AgentScreen />;
}
