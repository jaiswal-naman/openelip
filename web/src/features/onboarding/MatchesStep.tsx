"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { CheckGlyph } from "@/components/icons/design";
import { Button } from "@/components/ui/Button";
import { LinkButton } from "@/components/ui/LinkButton";
import { Panel } from "@/components/ui/Panel";
import { AiOffNotice, ErrorState } from "@/components/ui/States";
import { authKeys, useMe } from "@/features/auth/queries";
import { saveTimeZone } from "@/features/brief/queries";
import { MatchCard } from "@/features/matches/MatchCard";
import { todayQuery } from "@/features/matches/queries";
import { useApi } from "@/lib/api/context";
import { describeFailure } from "@/lib/api/problems";
import { useViewer } from "@/lib/viewer";
import { TimeZoneSelect } from "@/ui/patterns/TimeZoneSelect";
import { GlobeGlyph, SparkleGlyph } from "./glyphs";
import { StepFoot } from "./StepFoot";
import styles from "./steps.module.css";

const POLL_MS = 5_000;
// The first run is queued by a sweep that looks once a minute and then scores jobs one after another, so it can take a
// while. Two minutes of looking, then the page says where the answer will be instead of waiting for ever.
const POLL_LIMIT = 24;
const EVIDENCE_TASK = "match.evidence.score"; // the model task that makes the requirement tables
const TODAY_CARDS = 5; // the most a day can show (MAT-02)
const BRIEF_TIME = "07:00"; // the brief is ready by 07:00 local time (BRIEF-01); the clock below draws this time

/**
 * Onboarding step 7 (design 00-onboarding-07-first-matches-step): the time zone the 07:00 brief is read in, detected from the
 * browser and confirmed, and then the first matches, the same cards as Today, which count toward today's five. Confirming
 * saves the zone and starts looking: the page asks for today's matches until a run has finished for the day. Zero is a valid
 * answer and is said plainly.
 */
export function MatchesStep({ onBack }: { onBack?: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const viewer = useViewer();
  const me = useMe();
  const [chosen, setChosen] = useState<string | null>(null); // null until the person picks another: the detected zone stands
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(viewer.timeZone);
  const [confirmed, setConfirmed] = useState(false);
  const zone = chosen ?? viewer.timeZone;

  const save = useMutation({
    mutationFn: () => saveTimeZone(api, zone),
    onSuccess: (updated) => {
      queryClient.setQueryData(authKeys.me, updated);
      setConfirmed(true);
    },
  });
  const today = useQuery({
    ...todayQuery(api),
    enabled: confirmed,
    refetchInterval: (query) => ((query.state.data?.run ?? null) === null && query.state.dataUpdateCount < POLL_LIMIT ? POLL_MS : false),
  });

  const aiOn = me.data ? me.data.capabilities.includes(EVIDENCE_TASK) : true;
  const matches = today.data?.matches ?? [];
  const finished = today.data !== undefined && today.data.run !== null;
  // How many times the answer has come back, read from the cache. `dataUpdatedAt` is read so this renders again on every
  // answer: an answer equal to the last one leaves `data` as it was, and a render that did not read it would be skipped.
  const looks = today.dataUpdatedAt > 0 ? (queryClient.getQueryState(todayQuery(api).queryKey)?.dataUpdateCount ?? 0) : 0;
  const stillLooking = confirmed && !today.isError && !finished && looks < POLL_LIMIT;

  return (
    <>
      <Panel title="Your brief" sub="When your daily brief arrives">
        <div className={styles.brief}>
          <Clock />
          <div className={styles.bmid}>
            <p className={styles.btime}>
              {BRIEF_TIME}
              <small>your brief, by this time</small>
            </p>
            <p className={styles.bline}>
              Your brief arrives by {BRIEF_TIME} in{" "}
              <span className={styles.tz}>
                <GlobeGlyph size={13} />
                {zone}
              </span>
              {!editing && !confirmed && (
                <Button
                  size="sm"
                  aria-label="Change time zone"
                  onPress={() => {
                    setDraft(zone);
                    setEditing(true);
                  }}
                >
                  Change
                </Button>
              )}
            </p>
            {editing && (
              <div className={styles.tzedit}>
                <TimeZoneSelect value={draft} onChange={setDraft} />
                <Button
                  variant="primary"
                  onPress={() => {
                    setChosen(draft);
                    setEditing(false);
                  }}
                >
                  <CheckGlyph size={14} />
                  Save
                </Button>
                <Button onPress={() => setEditing(false)}>Cancel</Button>
              </div>
            )}
            {save.isError && (
              <p role="alert" className={styles.alert}>
                {describeFailure(save.error)} Your time zone was not saved.
              </p>
            )}
          </div>
        </div>
      </Panel>

      {confirmed && (
        <Panel title="Your first matches" delay={60}>
          <div className={styles.first}>
            {!aiOn && (
              <AiOffNotice>
                Requirement tables need a model key, and this server has none set. Jobs are still found and your hard constraints still apply, but none can
                be checked against your record, so none is shown as a match.
              </AiOffNotice>
            )}
            {today.isError ? (
              <ErrorState what="Could not load your first matches." error={today.error} onRetry={() => void today.refetch()} />
            ) : stillLooking ? (
              <p role="status" className="muted">
                Looking for your first matches. This can take a minute.
              </p>
            ) : !finished ? (
              <p>Your first run has not finished yet. Its matches will appear on Today, and your first brief arrives tomorrow by 07:00.</p>
            ) : matches.length > 0 ? (
              <ul className={styles.cards}>
                {matches.slice(0, TODAY_CARDS).map((match) => (
                  <li key={match.decision_id}>
                    <MatchCard match={match} headingLevel={3} />
                  </li>
                ))}
              </ul>
            ) : (
              aiOn && <p>Nothing in the current index meets your constraints well enough yet. Your first brief arrives tomorrow by 07:00.</p>
            )}
          </div>
        </Panel>
      )}

      <StepFoot
        onBack={onBack}
        next={
          confirmed ? (
            <LinkButton href="/app/today" variant="primary">
              Go to Today
            </LinkButton>
          ) : (
            <Button variant="primary" isPending={save.isPending} onPress={() => save.mutate()}>
              <SparkleGlyph size={15} />
              Confirm and look for my first matches
            </Button>
          )
        }
      />
    </>
  );
}

/** The clock of the design, its hands at 07:00. Decoration that states its time in words for screen readers. */
function Clock() {
  return (
    <svg className={styles.clock} viewBox="0 0 96 96" width="112" height="112" role="img" aria-label={`Clock showing ${BRIEF_TIME}`}>
      <circle className={styles.face} cx="48" cy="48" r="40" strokeWidth="1.5" />
      <g className={styles.tick} strokeWidth="2" strokeLinecap="round">
        <path d="M48 13v5" />
        <path d="M83 48h-5" />
        <path d="M48 83v-5" />
        <path d="M13 48h5" />
      </g>
      <path className={styles.hourHand} d="M48 48L35 70.5" strokeWidth="4" strokeLinecap="round" />
      <path className={styles.minuteHand} d="M48 48V20" strokeWidth="2.5" strokeLinecap="round" />
      <circle className={styles.hub} cx="48" cy="48" r="3.5" />
    </svg>
  );
}
