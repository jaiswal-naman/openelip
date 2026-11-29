"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { Donut } from "@/components/charts/Donut";
import { MeterLegend } from "@/components/charts/Legend";
import { SegmentMeter } from "@/components/charts/SegmentMeter";
import { toneColor } from "@/components/charts/tones";
import { CompanyBadge } from "@/components/ui/CompanyBadge";
import { Compose } from "@/components/ui/Compose";
import { LinkButton } from "@/components/ui/LinkButton";
import { Panel } from "@/components/ui/Panel";
import { QuestionChips } from "@/components/ui/QuestionChips";
import { ErrorState } from "@/components/ui/States";
import { CountBadge } from "@/components/ui/Tag";
import { matchDecisions } from "@/features/brief/BriefCampaignItems";
import { boardQuery, pendingApprovalsQuery } from "@/features/campaigns/queries";
import { latestBriefQuery, type MatchView, todayQuery, whyNotQuery } from "@/features/matches/queries";
import { groupWhyNot } from "@/features/matches/WhyNotList";
import { isOpenAsk, useIntroductions } from "@/features/introductions/api";
import { useApi } from "@/lib/api/context";
import { MATCH_REASON_LABELS } from "@/lib/labels";
import { approvalHref, approvalLine, greeting, homeDate, previousDay, reasonTone, requiredFit, suggestedQuestions } from "./home";
import styles from "./home.module.css";

/**
 * Today's Home (design Main.dc.html): the greeting, how today's matches fit (required items met, per role), why the rest were
 * screened out, what needs the person, and a box to ask the agent. Every number comes from the API: the match evidence, the
 * held-back ledger and the pending approvals. `date` shows another day ("?date=2026-11-28"); null is the person's today.
 * The other views of Today (`?view=matches`, `why-not`, `decisions`) stay where they were and are linked from here.
 */
export function HomeView({ date, intro }: { date: string | null; intro?: ReactNode }) {
  const api = useApi();
  const router = useRouter();
  const day = useQuery(todayQuery(api, date));
  const localDate = day.data?.local_date ?? null;
  const held = useQuery({ ...whyNotQuery(api, localDate ?? ""), enabled: localDate !== null && day.data?.run !== null });
  const pending = useQuery(pendingApprovalsQuery(api));
  const brief = useQuery(latestBriefQuery(api));
  const named = useQuery({ ...boardQuery(api, false), enabled: (pending.data?.length ?? 0) > 0 });
  const introductions = useIntroductions();
  const [question, setQuestion] = useState("");

  const matches = day.data?.matches ?? [];
  // TODO(backend): counts by reason belong on the run (REDESIGN_PLAN TODO 1); until then the browser groups the day's held-back
  // ledger (up to 1,000 rows), which is what the Why not view reads too.
  const groups = held.data !== undefined && day.data ? groupWhyNot(held.data, day.data.run) : [];
  const screenedOut = groups.reduce((sum, group) => sum + group.total, 0);
  // Jobs your rules removed before any model looked are thousands; in the ring they would hide the reasons the AI check gave,
  // so the ring draws only the checked reasons and the rules' count is its own legend line.
  const byRules = groups.find((group) => group.reason === "hard_constraint")?.total ?? 0;
  const checked = groups.filter((group) => group.reason !== "hard_constraint");
  const heldAfterCheck = screenedOut - byRules;
  const approvals = (pending.data ?? []).filter((approval) => approval.status === "pending");
  const queue = matchDecisions(brief.data?.decisions ?? []).length; // match and record decisions, reviewed on the Decisions view
  // An employer's introduction ask waits for the person too; its card, with the consent sheet, is on the Decisions view.
  const asks = (introductions.data ?? []).filter((item) => isOpenAsk(item)).length;
  const waiting = approvals.length + queue + asks;
  const companies = new Map((named.data?.columns ?? []).flatMap((column) => column.campaigns.map((card) => [card.id, card] as const)));
  const dated = (view: string) => `/app/today?view=${view}${date === null ? "" : `&date=${date}`}`;
  const isToday = date === null;

  return (
    <div className={styles.col}>
      <div>
        <p className={`t-eyebrow muted ${styles.eyebrow}`}>{localDate === null ? "Today" : homeDate(localDate)}</p>
        <h1 className={styles.greet} suppressHydrationWarning>
          {greeting(new Date(), day.data?.timezone ?? "UTC")}
        </h1>
        {pending.data !== undefined && (
          <p className={styles.sub}>
            {waiting === 0 ? "Nothing needs you right now." : `${waiting} ${waiting === 1 ? "decision needs" : "decisions need"} you.`}
          </p>
        )}
      </div>

      {intro}

      <div className={styles.row2}>
        <Panel
          title={isToday ? "Fit across today's five" : "Fit across the day's five"}
          sub="Required items met, per role"
          action={{ href: dated("matches"), label: "All matches" }}
          delay={60}
          className={styles.fit}
        >
          {day.isError ? (
            <ErrorState what="Could not load the matches." error={day.error} onRetry={() => void day.refetch()} />
          ) : day.data === undefined ? (
            <p role="status" className={styles.note}>
              Loading the matches.
            </p>
          ) : matches.length === 0 ? (
            <div className={styles.empty}>
              <p>
                {day.data.run === null
                  ? "No match run has finished for this day yet. Runs start after 03:00 in your time zone."
                  : "Nothing met your constraints well enough on this day."}
              </p>
              <Link href={`/app/today?date=${previousDay(day.data.local_date)}`}>See the day before</Link>
            </div>
          ) : (
            <>
              <ul className={styles.frows}>
                {matches.map((match) => (
                  <FitRow key={match.decision_id} match={match} widest={Math.max(...matches.map((item) => requiredFit(item).total))} />
                ))}
              </ul>
              <MeterLegend on="met" off="not yet shown in your record" />
            </>
          )}
        </Panel>

        <Panel
          title="Screened out"
          sub={held.data === undefined ? "Each with a reason" : `${screenedOut.toLocaleString("en-US")} ${screenedOut === 1 ? "role" : "roles"}, each with a reason`}
          action={{ href: dated("why-not"), label: "Why not" }}
          delay={120}
          className={styles.screened}
        >
          {held.isError ? (
            <ErrorState what="Could not load what was held back." error={held.error} onRetry={() => void held.refetch()} />
          ) : day.data?.run === null ? (
            <p className={styles.note}>Nothing was screened out: no match run has finished for this day yet.</p>
          ) : held.data === undefined ? (
            <p role="status" className={styles.note}>
              Loading what was held back.
            </p>
          ) : (
            <div className={styles.donut}>
              <Donut
                caption="after AI check"
                label={`${heldAfterCheck} roles held back after the AI check`}
                slices={checked.map((group, index) => ({ label: MATCH_REASON_LABELS[group.reason], value: group.total, tone: reasonTone(group.reason, index) }))}
              />
              <ul className={styles.legend}>
                {checked.map((group, index) => (
                  <li key={group.reason}>
                    <Link href={dated("why-not")} className={styles.reason}>
                      <i aria-hidden="true" style={{ background: toneColor(reasonTone(group.reason, index)) }} />
                      <span>{MATCH_REASON_LABELS[group.reason]}</span>
                      <b>{group.total}</b>
                    </Link>
                  </li>
                ))}
                {byRules > 0 && (
                  <li className={styles.byRules}>
                    <Link href={dated("why-not")} className={styles.reason}>
                      <i aria-hidden="true" />
                      <span>Removed by your rules first</span>
                      <b>{byRules.toLocaleString("en-US")}</b>
                    </Link>
                  </li>
                )}
              </ul>
            </div>
          )}
        </Panel>
      </div>

      <Panel
        title="Needs you"
        slim
        delay={180}
        aside={
          pending.data !== undefined && (
            <CountBadge tone={waiting === 0 ? "ok" : "bad"}>
              {waiting === 0 ? "all clear" : `${waiting} ${waiting === 1 ? "decision" : "decisions"}`}
            </CountBadge>
          )
        }
      >
        {pending.isError ? (
          <ErrorState what="Could not load what waits for you." error={pending.error} onRetry={() => void pending.refetch()} />
        ) : pending.data === undefined ? (
          <p role="status" className={styles.note}>
            Loading what waits for you.
          </p>
        ) : waiting === 0 ? (
          <p className={styles.note}>Nothing needs you right now.</p>
        ) : (
          <>
            {approvals.length > 0 && (
              <ul className={styles.dgrid}>
                {approvals.map((approval) => {
                  const card = approval.campaign_id === null ? undefined : companies.get(approval.campaign_id);
                  const company = card?.company_name;
                  const href = approvalHref(approval);
                  return (
                    <li key={approval.id} className={styles.dcard}>
                      <CompanyBadge name={company ?? "?"} logoUrl={card?.company_logo_url ?? undefined} />
                      <div className={styles.dmid}>
                        <b>{company ?? "An application"}</b>
                        <small>{approvalLine(approval)}</small>
                      </div>
                      {href !== null && (
                        <LinkButton href={href} variant="primary" size="sm" label={company === undefined ? undefined : `Review packet for ${company}`}>
                          Review packet
                        </LinkButton>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {asks > 0 && (
              <p className={styles.note}>
                {asks} {asks === 1 ? "employer asks" : "employers ask"} to introduce you; answer in the{" "}
                <Link href="/app/today?view=decisions">review queue</Link>.
              </p>
            )}
            {queue > 0 && (
              <p className={styles.note}>
                {queue} {queue === 1 ? "decision" : "decisions"} from your brief wait in the <Link href="/app/today?view=decisions">review queue</Link>.
              </p>
            )}
          </>
        )}
      </Panel>

      <QuestionChips label="Suggested questions" questions={suggestedQuestions(matches, screenedOut)} onPick={setQuestion} />

      <Compose
        label="Ask your agent"
        placeholder="Ask about your matches, applications or record…"
        value={question}
        onChange={setQuestion}
        onSubmit={(text) => router.push(`/app/agent?q=${encodeURIComponent(text)}`)}
        sendLabel="Send to the agent"
      />
    </div>
  );
}

/** One match: the company badge, the company and role, a cell per required item, and "met / total". Opens the match. */
function FitRow({ match, widest }: { match: MatchView; widest: number }) {
  const fit = requiredFit(match);
  return (
    <li>
      <Link href={`/app/matches/${match.decision_id}`} className={styles.frow}>
        <CompanyBadge name={match.job.company_name} logoUrl={match.job.company_logo_url ?? undefined} />
        <span className={styles.ft}>
          <b>{match.job.company_name}</b>
          <small>{match.job.title}</small>
        </span>
        {fit.total > 0 ? (
          <>
            {/* Cells keep one width across rows: a role with fewer required items draws a shorter meter, as designed */}
            <SegmentMeter met={fit.met} total={fit.total} className={styles.meter} style={{ ["--cells" as string]: fit.total, ["--widest" as string]: widest }} />
            <span className={styles.fn}>
              {fit.met}
              <em>/{fit.total}</em>
            </span>
          </>
        ) : (
          <span className={styles.none}>No required items listed</span>
        )}
      </Link>
    </li>
  );
}
