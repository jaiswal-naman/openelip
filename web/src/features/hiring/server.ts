import { notFound, redirect } from "next/navigation";
import { meQuery } from "@/features/auth/queries";
import { serverApi } from "@/lib/api/server";
import { makeQueryClient } from "@/lib/query";

/**
 * The server-side check of a hiring-desk page. Nobody signed in goes to sign in and comes back to `path` (a deep link
 * wins). Someone who belongs to no organization gets the Phase 1 not-found page, except on /hire/roles where they create or
 * join one. In local mode the one owner is also the employer, so every hiring page opens and says where to set the desk
 * up instead of hiding behind not-found. If the API cannot answer, the page is shown and each region says what failed. The API decides who sees what.
 */
export async function guardHiringPage(path: string, options: { allowNoOrganization?: boolean } = {}): Promise<void> {
  const me = await makeQueryClient()
    .fetchQuery(meQuery(await serverApi()))
    .catch(() => undefined);
  if (me === null) redirect(`/sign-in?next=${encodeURIComponent(path)}`);
  const local = process.env.APP_MODE === "local";
  if (me !== undefined && !options.allowNoOrganization && !local && (me.organizations ?? []).length === 0) notFound();
}
