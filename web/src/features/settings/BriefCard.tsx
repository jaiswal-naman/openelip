"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/States";
import { Tag } from "@/components/ui/Tag";
import { authKeys, useMe } from "@/features/auth/queries";
import { type BriefChoices, type BriefFrequency, DEFAULT_WEEKDAY, saveBriefSettings } from "@/features/brief/queries";
import { useApi } from "@/lib/api/context";
import { describeFailure } from "@/lib/api/problems";
import type { Me } from "@/lib/api/types";
import { BRIEF_FREQUENCY_LABELS } from "@/lib/labels";
import { NativeSelect } from "@/ui/patterns/NativeSelect";
import { TimeZoneSelect } from "@/ui/patterns/TimeZoneSelect";
import { CardHead } from "./CardHead";
import { Choice, SwitchBox } from "./controls";
import styles from "./settings.module.css";

const FREQUENCIES: BriefFrequency[] = ["daily", "weekly", "paused"];
// ISO weekdays, as the API counts them: 1 is Monday and 7 is Sunday.
const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((name, index) => ({ value: String(index + 1), label: name }));

export const briefEmailIsOn = (me: Me) => me.consents.some((consent) => consent.purpose === "brief_email" && consent.granted);

/** 02 Morning brief (BRF-03): how often, which time zone, and whether it is also emailed. Kept here until Save. */
export function BriefCard() {
  const me = useMe();
  return (
    <>
      <CardHead id="brief" />
      {me.error ? (
        <ErrorState what="Could not load your brief settings." error={me.error} onRetry={() => void me.refetch()} />
      ) : !me.data ? (
        <p role="status" className={styles.mut}>
          Loading your brief settings.
        </p>
      ) : (
        <BriefForm me={me.data} />
      )}
    </>
  );
}

/**
 * The email switch is the `brief_email` consent: turning it off here, or with the link in any email, ends the same consent.
 * Save sends everything in one request, so it is all or nothing.
 */
function BriefForm({ me }: { me: Me }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const emailWas = briefEmailIsOn(me);
  const [choices, setChoices] = useState<BriefChoices>({
    timezone: me.timezone,
    frequency: me.brief.frequency,
    weekday: me.brief.weekday ?? DEFAULT_WEEKDAY,
    emailOn: emailWas,
  });
  const save = useMutation({
    mutationFn: () => saveBriefSettings(api, choices, choices.emailOn !== emailWas),
    onSuccess: (updated) => queryClient.setQueryData(authKeys.me, updated),
  });

  // Any change takes "Saved" away: it said the old choices were kept.
  function change(next: Partial<BriefChoices>) {
    setChoices((current) => ({ ...current, ...next }));
    save.reset();
  }

  return (
    <>
      <p className={styles.tx}>
        One brief, ready by 07:00 in the time zone below: the decisions waiting for you and what was done. It always appears on{" "}
        <Link href="/app/today">Today</Link>; the email is optional.
      </p>
      <div className={styles.g2}>
        <div>
          <span className={styles.glab} id="brief-freq">
            How often
          </span>
          <Choice
            label="How often"
            labelledBy="brief-freq"
            value={choices.frequency}
            options={FREQUENCIES.map((value) => ({ value, label: BRIEF_FREQUENCY_LABELS[value] }))}
            onChange={(frequency) => change({ frequency })}
          />
        </div>
        <TimeZoneSelect value={choices.timezone} onChange={(timezone) => change({ timezone })} />
        {choices.frequency === "weekly" && (
          <NativeSelect label="Day of the week" value={String(choices.weekday)} onChange={(value) => change({ weekday: Number(value) })} options={WEEKDAYS} />
        )}
      </div>
      {choices.frequency === "paused" && (
        <p className={styles.mut}>While it is paused no brief is made and no email is sent. Decisions already waiting stay on Today.</p>
      )}
      <SwitchBox
        label="Email me the brief"
        checked={choices.emailOn}
        onChange={(emailOn) => change({ emailOn })}
        hint={
          choices.emailOn
            ? "On. The brief is also emailed to you. Every email has a link that turns this off in one click."
            : "Off. Decisions still appear on Today, and nothing is emailed."
        }
      />
      <div className={styles.row}>
        <Button variant="primary" isPending={save.isPending} onPress={() => save.mutate()}>
          Save
        </Button>
        <span role="status">{save.isSuccess && <Tag tone="ok">Saved</Tag>}</span>
      </div>
      {save.isError && (
        <p role="alert" className={styles.err}>
          {describeFailure(save.error)} Nothing was changed.
        </p>
      )}
    </>
  );
}
