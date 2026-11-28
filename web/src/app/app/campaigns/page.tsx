import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { meQuery } from "@/features/auth/queries";
import { applicationsQuery } from "@/features/applications/queries";
import { ApplicationsSection } from "@/features/applications/ApplicationsSection";
import { Board } from "@/features/campaigns/Board";
import { CampaignsTitle } from "@/features/campaigns/CampaignsTitle";
import { boardQuery } from "@/features/campaigns/queries";
import styles from "@/features/campaigns/board.module.css";
import { serverApi } from "@/lib/api/server";
import { makeQueryClient } from "@/lib/query";

export const metadata: Metadata = { title: "Applications" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * The place applications are tracked (APP-01; design 08-applications-board): the head with its stat tiles, the campaigns as a
 * board or a list (`?view=list`, `?closed=1`), and the applications the person recorded. The board and the applications are
 * fetched here and handed to the client, so the page renders with its numbers. No session goes to sign in and back.
 */
export default async function CampaignsRoute({ searchParams }: Props) {
  const asked = await searchParams;
  const queryClient = makeQueryClient();
  const api = await serverApi();
  const me = await queryClient.fetchQuery(meQuery(api)).catch(() => undefined);
  if (me === null) {
    const query = new URLSearchParams();
    for (const name of ["view", "closed"]) {
      const value = asked[name];
      if (typeof value === "string") query.set(name, value);
    }
    const next = query.toString() === "" ? "/app/campaigns" : `/app/campaigns?${query.toString()}`;
    redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  }
  const closed = asked.closed === "1";
  // A failed prefetch is not thrown: the client asks again and shows the region's error with Retry.
  await Promise.all([queryClient.prefetchQuery(boardQuery(api, closed)), queryClient.prefetchQuery(applicationsQuery(api))]);

  return (
    <div className={`container page ${styles.root}`}>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <Suspense fallback={<p role="status">Loading your campaigns…</p>}>
          <CampaignsTitle />
          <Board />
        </Suspense>
        <ApplicationsSection />
      </HydrationBoundary>
    </div>
  );
}
