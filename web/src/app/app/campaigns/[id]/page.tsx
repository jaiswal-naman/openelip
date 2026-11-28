import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FootLine } from "@/components/shell/FootLine";
import { applicationsQuery } from "@/features/applications/queries";
import { meQuery } from "@/features/auth/queries";
import { CampaignView } from "@/features/campaigns/CampaignView";
import { campaignQuery, packetQuery } from "@/features/campaigns/queries";
import { recorderQuery } from "@/features/recorder/queries";
import { serverApi } from "@/lib/api/server";
import { INDEPENDENCE_STATEMENT } from "@/lib/product";
import { makeQueryClient } from "@/lib/query";

export const metadata: Metadata = { title: "Campaign" };

type Props = { params: Promise<{ id: string }> };

/**
 * One campaign. No session goes to sign in and comes back here; an id that is not the person's shows the not-found message.
 * The campaign, its recorder rows (the header's checks and approval time) and the applications are asked for together on the
 * server, then the packet once the campaign names it, so the header and the Packet tab render without a waterfall.
 */
export default async function CampaignRoute({ params }: Props) {
  const { id } = await params;
  const queryClient = makeQueryClient();
  const api = await serverApi();
  const me = await queryClient.fetchQuery(meQuery(api)).catch(() => undefined);
  if (me === null) redirect(`/sign-in?next=${encodeURIComponent(`/app/campaigns/${id}`)}`);
  await Promise.all([
    queryClient.prefetchQuery(campaignQuery(api, id)),
    queryClient.prefetchQuery(recorderQuery(api, id)),
    queryClient.prefetchQuery(applicationsQuery(api)),
  ]);
  const packetId = queryClient.getQueryData(campaignQuery(api, id).queryKey)?.packet?.id;
  if (packetId !== undefined) await queryClient.prefetchQuery(packetQuery(api, packetId));
  return (
    <>
      <div className="container page">
        <HydrationBoundary state={dehydrate(queryClient)}>
          <CampaignView id={id} />
        </HydrationBoundary>
      </div>
      <FootLine>{INDEPENDENCE_STATEMENT}</FootLine>
    </>
  );
}
