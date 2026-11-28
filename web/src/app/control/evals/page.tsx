import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { evalsQuery, suiteHistoryQuery } from "@/features/control/queries";
import { EvalsView } from "@/features/control/EvalsView";
import { serverApi } from "@/lib/api/server";
import { isFailure } from "@/lib/api/errors";
import { makeQueryClient } from "@/lib/query";

export const metadata: Metadata = { title: "Evals" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * Any signed-in person may read the scoreboard. The same session check as the costs page; any other failure is shown with
 * Retry. When a suite has a stored result, the history the Gold sets tab charts first (`?suite=`, or the first measured one)
 * is fetched here too, so the chart does not wait for a second round trip.
 */
export default async function EvalsPage({ searchParams }: Props) {
  const asked = await searchParams;
  const queryClient = makeQueryClient();
  const api = await serverApi();
  const result = await Promise.allSettled([queryClient.fetchQuery(evalsQuery(api))]);
  if (result.some((one) => one.status === "rejected" && isFailure(one.reason, "unauthenticated"))) {
    const tab = typeof asked.tab === "string" ? `?tab=${encodeURIComponent(asked.tab)}` : "";
    redirect(`/sign-in?next=${encodeURIComponent(`/control/evals${tab}`)}`);
  }
  const board = result[0].status === "fulfilled" ? result[0].value : null;
  const measured = (board?.suites ?? []).filter((suite) => suite.result !== null).map((suite) => suite.suite);
  const wanted = typeof asked.suite === "string" && measured.includes(asked.suite) ? asked.suite : measured[0];
  if (wanted !== undefined && asked.tab !== "wind") await queryClient.prefetchQuery(suiteHistoryQuery(api, wanted));

  return (
    <div className="container page">
      <HydrationBoundary state={dehydrate(queryClient)}>
        <EvalsView />
      </HydrationBoundary>
    </div>
  );
}
