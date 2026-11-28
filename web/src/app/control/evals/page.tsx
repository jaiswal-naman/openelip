import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { evalsQuery } from "@/features/control/queries";
import { EvalsView } from "@/features/control/EvalsView";
import { serverApi } from "@/lib/api/server";
import { isFailure } from "@/lib/api/errors";
import { makeQueryClient } from "@/lib/query";

export const metadata: Metadata = { title: "Evals" };

/** Any signed-in person may read the scoreboard. The same session check as the costs page; any other failure is shown with Retry. */
export default async function EvalsPage() {
  const queryClient = makeQueryClient();
  const api = await serverApi();
  const result = await Promise.allSettled([queryClient.fetchQuery(evalsQuery(api))]);
  if (result.some((one) => one.status === "rejected" && isFailure(one.reason, "unauthenticated"))) {
    redirect(`/sign-in?next=${encodeURIComponent("/control/evals")}`);
  }

  return (
    <div className="container page">
      <HydrationBoundary state={dehydrate(queryClient)}>
        <EvalsView />
      </HydrationBoundary>
    </div>
  );
}
