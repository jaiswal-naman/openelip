import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { meQuery } from "@/features/auth/queries";
import { autonomyQuery } from "@/features/autonomy/queries";
import { sectionFrom } from "@/features/settings/sections";
import { SettingsView } from "@/features/settings/SettingsView";
import { subprocessorsQuery } from "@/features/trust/queries";
import { serverApi } from "@/lib/api/server";
import { makeQueryClient } from "@/lib/query";

export const metadata: Metadata = { title: "Settings" };

type Props = { searchParams: Promise<{ section?: string | string[] }> };

/**
 * Settings (design 26-settings): six numbered sections, one card at a time. `?section=` names the card (older names such as
 * `privacy` still work); no session goes to sign in and comes back to the same card. Everything every card and the section
 * list read is fetched here at once, so switching cards never waits on the network.
 */
export default async function SettingsPage({ searchParams }: Props) {
  const asked = (await searchParams).section;
  const section = sectionFrom(Array.isArray(asked) ? asked[0] : asked);
  const queryClient = makeQueryClient();
  const api = await serverApi();
  const me = await queryClient.fetchQuery(meQuery(api)).catch(() => undefined);
  if (me === null) redirect(`/sign-in?next=${encodeURIComponent(`/app/settings?section=${section}`)}`);
  await Promise.all([queryClient.prefetchQuery(subprocessorsQuery(api)), queryClient.prefetchQuery(autonomyQuery(api))]);

  return (
    <div className="container page">
      <HydrationBoundary state={dehydrate(queryClient)}>
        <SettingsView initial={section} local={process.env.APP_MODE === "local"} />
      </HydrationBoundary>
    </div>
  );
}
