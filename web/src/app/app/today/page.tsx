import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FootLine } from "@/components/shell/FootLine";
import { meQuery } from "@/features/auth/queries";
import { pendingApprovalsQuery } from "@/features/campaigns/queries";
import { GetStarted } from "@/features/local/GetStarted";
import { decisionCountsQuery, latestBriefQuery, todayQuery, whyNotQuery } from "@/features/matches/queries";
import { TodayView } from "@/features/matches/TodayView";
import { ISO_DATE } from "@/features/today/home";
import { HomeView } from "@/features/today/HomeView";
import { serverApi } from "@/lib/api/server";
import { INDEPENDENCE_STATEMENT } from "@/lib/product";
import { makeQueryClient } from "@/lib/query";

export const metadata: Metadata = { title: "Today" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/**
 * Today. With no `?view=` (and no `?decision=` from an email link) it opens on Home: the greeting, the fit of the day's
 * matches, what was screened out, what needs the person and the ask box. `?view=decisions|matches|why-not` opens the
 * earlier views, and `?date=YYYY-MM-DD` shows Home for another day. No session cookie, or one the API no longer knows, goes
 * to sign in and comes back here with the view or the decision an email link named. If the API cannot answer at all, the
 * page is shown and each region says what failed with Retry.
 */
export default async function TodayRoute({ searchParams }: Props) {
  const asked = await searchParams;
  const queryClient = makeQueryClient();
  const api = await serverApi();
  const me = await queryClient.fetchQuery(meQuery(api)).catch(() => undefined);
  if (me === null) {
    const wanted = new URLSearchParams();
    for (const name of ["view", "decision", "date"]) {
      const value = one(asked[name]);
      if (value !== undefined) wanted.set(name, value);
    }
    const query = wanted.toString();
    redirect(`/sign-in?next=${encodeURIComponent(query === "" ? "/app/today" : `/app/today?${query}`)}`);
  }
  const home = one(asked.view) === undefined && one(asked.decision) === undefined;
  const local = process.env.APP_MODE === "local";

  if (home) {
    const asDate = one(asked.date);
    const date = asDate !== undefined && ISO_DATE.test(asDate) ? asDate : null;
    await Promise.all([
      queryClient.prefetchQuery(todayQuery(api, date)),
      queryClient.prefetchQuery(latestBriefQuery(api)),
      queryClient.prefetchQuery(pendingApprovalsQuery(api)),
    ]);
    const day = queryClient.getQueryData(todayQuery(api, date).queryKey);
    if (day !== undefined && day.run !== null) await queryClient.prefetchQuery(whyNotQuery(api, day.local_date));
    return (
      <>
        <div className="container narrow page">
          <HydrationBoundary state={dehydrate(queryClient)}>
            <HomeView date={date} intro={local ? <GetStarted /> : undefined} />
          </HydrationBoundary>
        </div>
        <FootLine>Answers come only from your record and today&apos;s verified jobs. {INDEPENDENCE_STATEMENT}</FootLine>
      </>
    );
  }

  const asDate = one(asked.date);
  const pinned = asDate !== undefined && ISO_DATE.test(asDate) ? asDate : null;
  await Promise.all([
    queryClient.prefetchQuery(todayQuery(api, pinned)),
    queryClient.prefetchQuery(latestBriefQuery(api)),
    queryClient.prefetchQuery(pendingApprovalsQuery(api)),
  ]);
  const date = queryClient.getQueryData(todayQuery(api, pinned).queryKey)?.local_date;
  // The views' headings and tab counts read the day's screened-out counts, so the first paint has them too.
  if (date !== undefined) {
    await Promise.all([
      queryClient.prefetchQuery(decisionCountsQuery(api, date)),
      one(asked.view) === "why-not" ? queryClient.prefetchQuery(whyNotQuery(api, date)) : undefined,
    ]);
  }

  return (
    <>
      <div className="container page">
        <HydrationBoundary state={dehydrate(queryClient)}>
          <TodayView intro={local ? <GetStarted /> : undefined} />
        </HydrationBoundary>
      </div>
      <FootLine>{INDEPENDENCE_STATEMENT}</FootLine>
    </>
  );
}
