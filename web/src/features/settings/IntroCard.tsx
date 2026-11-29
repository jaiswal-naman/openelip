"use client";

import Link from "next/link";
import { ErrorState } from "@/components/ui/States";
import { useMe } from "@/features/auth/queries";
import { useOpenToIntroductions } from "@/features/introductions/api";
import { describeFailure } from "@/lib/api/problems";
import type { Me } from "@/lib/api/types";
import { CANDIDATE_INTRODUCTION_LABELS as WORDS } from "@/lib/labels";
import { CardHead } from "./CardHead";
import { SwitchBox } from "./controls";
import styles from "./settings.module.css";

export const introIsOn = (me: Me) => me.consents.some((consent) => consent.purpose === "open_to_introductions" && consent.granted);

/**
 * 03 Introductions (HIR-04, HIR-07): whether employers may ask at all. The switch is the `open_to_introductions` consent and
 * saves as soon as it is flipped, like a light switch; a failure puts it back and says so.
 */
export function IntroCard() {
  const me = useMe();
  const save = useOpenToIntroductions();
  const on = me.data ? introIsOn(me.data) : false;
  return (
    <>
      <CardHead id="intro" />
      <p className={styles.tx}>
        When this is on, an employer whose role fits your record can ask whether you would like to talk. You see exactly what would
        be shared, and nothing is shared until you accept.
      </p>
      {me.error ? (
        <ErrorState what="Could not load your settings." error={me.error} onRetry={() => void me.refetch()} />
      ) : !me.data ? (
        <p role="status" className={styles.mut}>
          Loading your settings.
        </p>
      ) : (
        <SwitchBox
          label={WORDS.openToIntroductions}
          checked={on}
          disabled={save.isPending}
          onChange={(next) => save.mutate(next)}
          hint={on ? "On. Employers whose role fits your record can ask to talk." : "Off. Asks you have already received stay open, and no new ones arrive."}
        />
      )}
      {save.isError && (
        <p role="alert" className={styles.err}>
          {describeFailure(save.error)} Nothing was changed.
        </p>
      )}
      <p className={styles.tx}>
        Employers you block never see you. <Link href="/app/record?tab=constraints">Block employers in your constraints</Link>.
      </p>
    </>
  );
}
