import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { meQuery } from "@/features/auth/queries";
import { runsQuery } from "@/features/control/queries";
import { RecorderList } from "@/features/recorder/RecorderList";
import { type RecorderRow, recorderEntryQuery, recorderQuery, recorderRunQuery } from "@/features/recorder/queries";
import { RecorderView } from "@/features/recorder/RecorderView";
import { serverApi } from "@/lib/api/server";
import { makeQueryClient } from "@/lib/query";

export const metadata: Metadata = { title: "Flight recorder" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The steps, then the one the page opens on (the asked step, else the first), so the replay paints with no second trip. */
async function prefetchSteps(
  queryClient: ReturnType<typeof makeQueryClient>,
  api: Awaited<ReturnType<typeof serverApi>>,
  steps: Promise<RecorderRow[]>,
  step: string | undefined,
) {
  const rows = await steps.catch(() => undefined);
  if (rows === undefined || rows.length === 0) return;
  const opened = rows.find((row) => String(row.id) === step) ?? rows[0];
  await queryClient.prefetchQuery(recorderEntryQuery(api, opened.id));
}

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/**
 * The flight recorder of one campaign (`?campaign_id=`) or one run (`?run_id=`) (GRD-03): every step the agents took, replayed one
 * at a time. With neither, the person's recent runs, each of which opens here. No session goes to sign in and back.
 */
export default async function RecorderPage({ searchParams }: Props) {
  const asked = await searchParams;
  const campaignId = one(asked.campaign_id);
  const runId = one(asked.run_id);
  const queryClient = makeQueryClient();
  const api = await serverApi();
  const me = await queryClient.fetchQuery(meQuery(api)).catch(() => undefined);
  if (me === null) {
    const wanted = new URLSearchParams();
    for (const name of ["campaign_id", "run_id", "step"]) {
      const value = one(asked[name]);
      if (value !== undefined) wanted.set(name, value);
    }
    const query = wanted.toString();
    redirect(`/sign-in?next=${encodeURIComponent(query === "" ? "/control/recorder" : `/control/recorder?${query}`)}`);
  }
  // The steps render from the server's answer; a failure to read them is shown on the page, with Retry
  if (campaignId !== undefined && UUID.test(campaignId)) {
    await prefetchSteps(queryClient, api, queryClient.fetchQuery(recorderQuery(api, campaignId)), one(asked.step));
    return (
      <div className="container page">
        <HydrationBoundary state={dehydrate(queryClient)}>
          <RecorderView campaignId={campaignId} />
        </HydrationBoundary>
      </div>
    );
  }
  if (runId !== undefined && UUID.test(runId)) {
    await prefetchSteps(queryClient, api, queryClient.fetchQuery(recorderRunQuery(api, runId)), one(asked.step));
    return (
      <div className="container page">
        <HydrationBoundary state={dehydrate(queryClient)}>
          <RecorderView runId={runId} />
        </HydrationBoundary>
      </div>
    );
  }
  // The list is a convenience: a failure to read it is shown on the page, with Retry, not thrown here
  await queryClient.prefetchQuery(runsQuery(api));
  return (
    <div className="container page">
      <HydrationBoundary state={dehydrate(queryClient)}>
        <RecorderList />
      </HydrationBoundary>
    </div>
  );
}
