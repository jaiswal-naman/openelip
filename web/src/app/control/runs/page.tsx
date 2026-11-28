import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { runsQuery } from "@/features/control/queries";
import { RunsView } from "@/features/control/RunsView";
import { serverApi } from "@/lib/api/server";
import { isFailure } from "@/lib/api/errors";
import { makeQueryClient } from "@/lib/query";

export const metadata: Metadata = { title: "Agent runs" };

/**
 * proxy.ts has already sent someone with no session cookie to sign in. This asks the API, which is what actually decides:
 * a cookie that is expired or revoked gets the same redirect. Any other failure is left for the client to show with Retry.
 */
export default async function RunsPage() {
  const queryClient = makeQueryClient();
  const api = await serverApi();
  const result = await Promise.allSettled([queryClient.fetchQuery(runsQuery(api))]);
  if (result.some((one) => one.status === "rejected" && isFailure(one.reason, "unauthenticated"))) {
    redirect(`/sign-in?next=${encodeURIComponent("/control/runs")}`);
  }

  return (
    <div className="container page">
      <HydrationBoundary state={dehydrate(queryClient)}>
        <RunsView />
      </HydrationBoundary>
    </div>
  );
}
