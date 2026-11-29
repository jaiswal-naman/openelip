"use client";

import Link from "next/link";
import { DataTable } from "@/components/ui/DataTable";
import { Panel } from "@/components/ui/Panel";
import { StatTile, StatTiles } from "@/components/ui/StatTile";
import { ErrorState } from "@/components/ui/States";
import { type OwedAnswer, useAnswer, useAnswerClock, useMembership } from "./api";
import { AnswerClock } from "./AnswerClock";
import { AnswerDialog } from "./AnswerDialog";
import { DeskEmpty, NotSetUp } from "./DeskEmpty";
import { HiringHead } from "./HiringHead";
import { OrgName } from "./HiringShell";
import styles from "./desk.module.css";

/** /hire/answers: everything the organization owes, soonest due first, overdue first of all (HIR-06, FRONTEND_UI 3.16). */
export function Answers() {
  const { membership, isLoading } = useMembership();
  if (isLoading) {
    return (
      <>
        <HiringHead title="Answers" lead={<p>Loading your hiring desk.</p>} />
        <div className={styles.skeleton} role="status" aria-label="Loading your hiring desk" />
      </>
    );
  }
  if (membership === null) {
    return (
      <>
        <HiringHead title="Answers" lead={<p>Your hiring desk is not set up yet.</p>} />
        <NotSetUp art="answers" />
      </>
    );
  }
  return <AnswersOf orgId={membership.id} orgName={membership.name} synthetic={membership.is_synthetic} />;
}

function AnswersOf({ orgId, orgName, synthetic }: { orgId: string; orgName: string; synthetic: boolean }) {
  const clock = useAnswerClock(orgId);
  const answer = useAnswer(null, orgId);
  const data = clock.data;
  const record = data?.answered_last_30_days;

  const head = (
    <HiringHead
      title="Answers"
      lead={
        <>
          <OrgName name={orgName} synthetic={synthetic} />
          <span>{record === undefined ? "The answers you owe candidates who said yes." : `Answered in the last 30 days: ${record.total}`}</span>
        </>
      }
    />
  );
  if (clock.isError)
    return (
      <>
        {head}
        <ErrorState what="Could not load your answers." error={clock.error} onRetry={() => void clock.refetch()} />
      </>
    );
  if (data === undefined)
    return (
      <>
        {head}
        <div className={styles.skeleton} role="status" aria-label="Loading your answers" />
      </>
    );

  const { owed, timezone, is_asking_paused: paused } = data;
  const sorted = [...owed].sort((a, b) => Number(b.is_overdue) - Number(a.is_overdue) || a.answer_due_at.localeCompare(b.answer_due_at));
  const overdue = sorted.filter((item) => item.is_overdue).length;
  const when = (iso: string | null) => (iso === null ? "-" : new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: timezone }));
  const due = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: timezone });
  const send = (item: OwedAnswer, verdict: "yes" | "no") => (reason: string) => answer.mutateAsync({ introductionId: item.introduction_id, answer: verdict, reason });

  return (
    <>
      {head}
      <StatTiles label="Your answers in numbers">
        <StatTile label="Owed" value={sorted.length} />
        <StatTile label="Overdue" value={overdue} small={overdue > 0 ? <span className={styles.overdue}>Answer these first</span> : "None overdue"} />
        <StatTile label="On time, 30 days" value={`${data.answered_last_30_days.on_time} of ${data.answered_last_30_days.total}`} />
        <StatTile label="New asks" value={paused ? "Paused" : "On"} small={paused ? "Until overdue answers are given" : "Introductions can be asked"} />
      </StatTiles>

      {sorted.length === 0 ? (
        <DeskEmpty art="answers" title="You owe no answers.">
          Every introduction that was accepted has an answer.
        </DeskEmpty>
      ) : (
        <Panel
          title={`You owe ${sorted.length} ${sorted.length === 1 ? "answer" : "answers"}`}
          sub={`Overdue first, then soonest due. Times in ${timezone}.`}
          delay={60}
        >
          <DataTable label="Answers owed" maxHeight="28rem">
            <thead>
              <tr>
                <th scope="col">Candidate</th>
                <th scope="col">Role</th>
                <th scope="col">Accepted</th>
                <th scope="col">Due</th>
                <th scope="col">Clock</th>
                <th scope="col">Answer</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((item) => (
                <tr key={item.introduction_id}>
                  <td className={styles.cellTitle}>{item.name ?? "Candidate"}</td>
                  <td>
                    <Link href={`/hire/shortlist/${item.role.id}`} className={styles.cellTitle}>
                      {item.role.title}
                    </Link>
                  </td>
                  <td className={styles.nowrap}>
                    <span className="t-data">{when(item.responded_at)}</span>
                  </td>
                  <td className={styles.nowrap}>
                    <span className="t-data">{due(item.answer_due_at)}</span>
                  </td>
                  <td className={styles.nowrap}>
                    <AnswerClock dueAt={item.answer_due_at} businessDaysLeft={item.business_days_left} isOverdue={item.is_overdue} timeZone={timezone} />
                  </td>
                  <td>
                    <span className={styles.answerBtns}>
                      <AnswerDialog answer="yes" candidate={item.name ?? "Candidate"} onSubmit={send(item, "yes")} onStale={() => void clock.refetch()} />
                      <AnswerDialog answer="no" candidate={item.name ?? "Candidate"} onSubmit={send(item, "no")} onStale={() => void clock.refetch()} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        </Panel>
      )}
    </>
  );
}
