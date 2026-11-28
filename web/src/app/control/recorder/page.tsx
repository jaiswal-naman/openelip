import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TitleBlock } from "@/components/ui/TitleBlock";
import { meQuery } from "@/features/auth/queries";
import { runsQuery } from "@/features/control/queries";
import { RunsList } from "@/features/control/RunsView";
import { RecorderView } from "@/features/recorder/RecorderView";
import { serverApi } from "@/lib/api/server";
import { makeQueryClient } from "@/lib/query";

export const metadata: Metadata = { title: "Flight recorder" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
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
  if (campaignId !== undefined && UUID.test(campaignId))
    return (
      <div className="container page">
        <RecorderView campaignId={campaignId} />
      </div>
    );
  if (runId !== undefined && UUID.test(runId))
    return (
      <div className="container page">
        <RecorderView runId={runId} />
      </div>
    );
  // The list is a convenience: a failure to read it is shown on the page, with Retry, not thrown here
  await queryClient.prefetchQuery(runsQuery(api));
  return (
    <div className="container page">
      <TitleBlock title="Flight recorder" lines={<p>Choose a run to replay it step by step.</p>} />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <RunsList next="/control/recorder" />
      </HydrationBoundary>
    </div>
  );
}
