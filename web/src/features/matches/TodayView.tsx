"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { Tab, TabList, TabPanel, Tabs } from "react-aria-components";
import { TitleBlock } from "@/components/ui/TitleBlock";
import { AiOffNotice, EmptyState, ErrorState } from "@/components/ui/States";
import { LocalTime } from "@/components/ui/Viewer";
import { useMe } from "@/features/auth/queries";
import { BriefCampaignItems, campaignItems, matchDecisions, withPendingApprovals } from "@/features/brief/BriefCampaignItems";
import { BriefIntroductions, introductionItems } from "@/features/brief/BriefIntroductions";
import { boardQuery, pendingApprovalsQuery } from "@/features/campaigns/queries";
import { isOpenAsk, useIntroductions } from "@/features/introductions/api";
import { TodayIntroductions } from "@/features/introductions/TodayIntroductions";
import { useApi } from "@/lib/api/context";
import { useViewer } from "@/lib/viewer";
import { ISO_DATE } from "@/features/today/home";
import { dayLabel, longDayLabel } from "./day";
import { DecisionCard, decisionIdOf } from "./DecisionCard";
import { countWord } from "./fit";
import { decisionCountsQuery, latestBriefQuery, todayQuery, whyNotQuery } from "./queries";
import styles from "./today.module.css";
import { type MatchSort, MatchSorter, TodayMatches } from "./TodayMatches";
import { TodayWhyNot } from "./TodayWhyNot";

const VIEWS = ["decisions", "matches", "why-not"] as const;
type View = (typeof VIEWS)[number];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SIGN_IN = `/sign-in?next=${encodeURIComponent("/app/today")}`;
const EVIDENCE_TASK = "match.evidence.score"; // the model task that makes the requirement tables

/**
 * Today (FRONTEND_UI 3.3): the morning brief as a review queue of decisions waiting, and what was done, today's matches, and everything held
 * back. The tab is `?view=` and the decision an email link opens is `?decision=`, so a reload, a shared link and the back
 * button all land where the person was. With decisions waiting the page opens on them; with none it opens on the matches.
 * Zero is a valid day, and the page says why it is empty instead of showing nothing.
 */
export function TodayView({ intro }: { intro?: ReactNode } = {}) {
  const api = useApi();
  const router = useRouter();
  const params = useSearchParams();
  const viewer = useViewer();
  const me = useMe();
  // Home's links carry the day it showed (?date=), so another day's Matches and Why not open on that day.
  const askedDate = params.get("date");
  const pinned = askedDate !== null && ISO_DATE.test(askedDate) ? askedDate : null;
  const day = useQuery(todayQuery(api, pinned));
  const brief = useQuery(latestBriefQuery(api));
  // What waits for approval right now, read live: a first day has no brief yet, and the brief lists at most five. A failed read
  // adds nothing (the brief's own items still show) rather than hiding the page.
  const pending = useQuery(pendingApprovalsQuery(api));
  const named = useQuery({ ...boardQuery(api, false), enabled: (pending.data?.length ?? 0) > 0 }); // company names for the lines, if they load

  // A session that ended while the page was open: back to sign in, and then back here.
  useEffect(() => {
    if (me.data === null) router.replace(SIGN_IN);
  }, [me.data, router]);

  const date = day.data?.local_date ?? null;
  // Introductions (Phase 6): each open ask is a card of its own, read from the introductions, not the brief; the brief's
  // introduction items are listed as lines only when their ask is no longer open, so nothing shows twice.
  const decisions = matchDecisions(brief.data?.decisions ?? []);
  const companies = new Map((named.data?.columns ?? []).flatMap((column) => column.campaigns.map((card) => [card.id, card.company_name] as const)));
  const agentItems = withPendingApprovals(campaignItems(brief.data?.decisions ?? []), pending.data ?? [], companies);
  const introductions = useIntroductions();
  const openAsks = (introductions.data ?? []).filter((item) => isOpenAsk(item));
  const briefAsks = introductionItems(brief.data?.decisions ?? []).filter((item) => !openAsks.some((ask) => ask.id === item.introduction_id));
  const waiting = decisions.length + openAsks.length + agentItems.filter((item) => item.kind === "approval").length;
  const known = brief.data !== undefined && !pending.isPending; // the brief and the live approvals have both answered
  const asked = params.get("view");
  const openId = params.get("decision");
  // Decisions come first when there are any, while the brief or the approvals are still loading, and when it could not be loaded (so the
  // failure is seen); a brief that holds none, or none yet, opens on the matches.
  const briefKnown = brief.data !== undefined && !brief.isError;
  const firstUseful: View = openId !== null || waiting > 0 || !briefKnown || pending.isPending ? "decisions" : "matches";
  // Chosen once, when the brief, the approvals and the introductions have all arrived: accepting the last open ask must not move the
  // person to Matches while the sheet closes, because the introduction they just accepted is listed under Decisions.
  const [opened, setOpened] = useState<View | null>(null);
  if (opened === null && briefKnown && !pending.isPending && (introductions.data !== undefined || introductions.isError)) {
    setOpened(firstUseful);
  }
  const view: View = (VIEWS as readonly string[]).includes(asked ?? "") ? (asked as View) : (opened ?? firstUseful);
  const held = useQuery({ ...whyNotQuery(api, date ?? ""), enabled: view === "why-not" && date !== null });
  // How many roles were screened out, by reason: one small read for the tab's count, the glance panel and the donut.
  const counts = useQuery({ ...decisionCountsQuery(api, date ?? ""), enabled: date !== null });
  const screened = counts.data === undefined ? undefined : counts.data.outcomes.withheld + counts.data.outcomes.filtered;
  const [sort, setSort] = useState<MatchSort>(params.get("sort") === "fit" ? "fit" : "rank");

  const matches = day.data?.matches ?? [];
  const aiOn = me.data ? me.data.capabilities.includes(EVIDENCE_TASK) : true; // not known yet: say nothing is off
  const paused = me.data?.brief.frequency === "paused";

  const dateSuffix = pinned === null ? "" : `&date=${pinned}`;

  function go(next: View) {
    router.push(`/app/today?view=${next}${dateSuffix}`, { scroll: false });
  }

  function sortBy(next: MatchSort) {
    setSort(next);
    router.replace(`/app/today?view=matches${next === "fit" ? "&sort=fit" : ""}${dateSuffix}`, { scroll: false });
  }

  // The Matches and Why not views have headings of their own (designs 02 and 03); Decisions keeps the brief's header.
  const eyebrow = date === null ? "Today" : `Today · ${longDayLabel(date, viewer.locale)}`;
  const heading =
    view === "matches" && day.data !== undefined
      ? {
          title: matches.length === 0 ? "No matches today." : `Today's ${countWord(matches.length)} ${matches.length === 1 ? "match" : "matches"}.`,
          lead: "Each role was checked open on its source today. Fit counts the required items your record already shows.",
        }
      : view === "why-not" && screened !== undefined
        ? {
            title: screened === 1 ? "Why 1 role didn't make it." : `Why ${screened} roles didn't make it.`,
            lead: "Every screened-out role keeps its reason. Pick a group to see the roles in it, the required item that is not met, and how many items your record has no evidence for yet.",
          }
        : null;

  return (
    <div className={styles.today}>
      {heading !== null ? (
        <header className={styles.viewHead}>
          <p className="t-label t-eyebrow">{eyebrow}</p>
          <div className={styles.viewTitle}>
            <h1 className="t-page">{heading.title}</h1>
            <p className={styles.viewLead}>{heading.lead}</p>
          </div>
        </header>
      ) : (
      <TitleBlock
        eyebrow="Today"
        title={date === null ? "Today" : `Today, ${dayLabel(date, viewer.locale)}`}
        lines={
          <>
            <p className={styles.lead}>
              {!known
                ? "Loading your brief."
                : waiting === 0
                  ? "Nothing needs you today."
                  : `${waiting} ${waiting === 1 ? "decision needs" : "decisions need"} you.`}
            </p>
            {brief.data?.delivery.email === "sent" && brief.data.delivery.email_sent_at && (
              <p className="t-small">
                Brief emailed <LocalTime iso={brief.data.delivery.email_sent_at} />
              </p>
            )}
          </>
        }
        cells={[
          { label: "Needs you", value: !known ? "…" : waiting, tone: waiting > 0 ? "redline" : "muted" },
          { label: "Matches", value: day.data === undefined ? "…" : matches.length },
          { label: "Brief", value: paused ? "Paused" : brief.data ? "Delivered" : "Not yet", tone: paused || !brief.data ? "muted" : "ok" },
        ]}
      />
      )}

      {paused && (
        <p className={styles.banner}>
          <span className={`t-label ${styles.bannerLabel}`}>Paused</span>
          <span>Your morning brief is paused. </span>
          <Link href="/app/settings?section=brief">Resume brief</Link>
        </p>
      )}

      {intro}

      <Tabs selectedKey={view} onSelectionChange={(key) => go(String(key) as View)}>
        <div className={styles.topRow}>
          <TabList aria-label="Today" className={styles.tabList}>
            {/* The name is the visible words with the count in brackets ("Decisions (2)"), never words that are not shown (WCAG 2.5.3) */}
            <Tab id="decisions" className={styles.tab}>
              Decisions
              {(brief.data || waiting > 0) && (
                <TabCount tone={waiting > 0 ? "bad" : undefined} value={waiting} />
              )}
            </Tab>
            <Tab id="matches" className={styles.tab}>
              Matches{day.data && <TabCount value={matches.length} />}
            </Tab>
            <Tab id="why-not" className={styles.tab}>
              Why not{screened !== undefined && <TabCount value={screened} />}
            </Tab>
          </TabList>
          {view === "matches" && matches.length > 1 && <MatchSorter sort={sort} onSort={sortBy} />}
        </div>

        <TabPanel id="decisions" className={styles.panel}>
          <TodayIntroductions openId={openId !== null && UUID.test(openId) ? openId : null} />
          {brief.isError ? (
            <ErrorState what="Could not load your brief." error={brief.error} onRetry={() => void brief.refetch()} />
          ) : brief.data === undefined ? (
            <p role="status" className="muted">
              Loading your brief.
            </p>
          ) : (
            <>
              {brief.data === null ? (
                agentItems.length === 0 && (
                  <EmptyState>Your first brief arrives by 07:00 tomorrow. Today&apos;s matches, if there are any, are on the Matches tab.</EmptyState>
                )
              ) : decisions.length === 0 ? (
                openAsks.length === 0 && agentItems.length === 0 && <EmptyState>Nothing needs you today.</EmptyState>
              ) : (
                <>
                  <p className={`t-label t-eyebrow ${styles.queueLabel}`}>Review queue</p>
                  <ul className={styles.list}>
                    {decisions.map((decision) => {
                      const id = decisionIdOf(decision);
                      return (
                        <li key={id ?? decision.kind}>
                          <DecisionCard
                            decision={decision}
                            feedback={matches.find((match) => match.decision_id === id)?.feedback}
                            isOpen={id !== null && id === openId && UUID.test(id)}
                          />
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
              <BriefIntroductions items={briefAsks} />
              <BriefCampaignItems items={agentItems} undoable={brief.data?.undoable ?? []} />
              {brief.data !== null && brief.data.done_since_last_brief.length > 0 && (
                <section aria-labelledby="done-heading" className={styles.done}>
                  <h2 id="done-heading" className="t-section">
                    What was done since your last brief
                  </h2>
                  <p className="t-small muted">Counted from your match runs.</p>
                  <ul className={styles.doneList}>
                    {brief.data.done_since_last_brief.map((line) => (
                      <li key={`${line.at}:${line.text}`}>
                        <span className="t-data muted">
                          <LocalTime iso={line.at} />
                        </span>{" "}
                        {line.text}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </TabPanel>

        <TabPanel id="matches" className={styles.panel}>
          {!aiOn && (
            <AiOffNotice>
              Requirement tables need a model key, and this server has none set. Jobs are still found and your hard constraints still
              apply, but none can be checked against your record, so none is shown as a match.
            </AiOffNotice>
          )}
          {day.isError ? (
            <ErrorState what="Could not load today's matches." error={day.error} onRetry={() => void day.refetch()} />
          ) : day.data === undefined ? (
            <p role="status" className="muted">
              Loading today&apos;s matches.
            </p>
          ) : (
            (aiOn || matches.length > 0) && (
              <TodayMatches
                day={day.data}
                sort={sort}
                glance={{
                  waiting: known ? waiting : undefined,
                  screened,
                  brief: paused ? "Paused" : brief.data === undefined ? undefined : brief.data ? "Delivered" : "Not yet",
                }}
              />
            )
          )}
        </TabPanel>

        <TabPanel id="why-not" className={styles.panel}>
          {held.isError || day.isError ? (
            <ErrorState
              what="Could not load what was held back."
              error={held.error ?? day.error}
              onRetry={() => {
                void day.refetch();
                void held.refetch();
              }}
            />
          ) : day.data === undefined || held.data === undefined ? (
            <p role="status" className="muted">
              Loading what was held back.
            </p>
          ) : (
            <TodayWhyNot rows={held.data} counts={counts.data} run={day.data.run} />
          )}
        </TabPanel>
      </Tabs>
    </div>
  );
}

/** A tab's count chip; screen readers hear it in brackets after the tab's name. */
function TabCount({ value, tone }: { value: number; tone?: "bad" }) {
  return (
    <>
      <span className="sr-only"> (</span>
      <em className={styles.tabCount} data-tone={tone}>
        {value}
      </em>
      <span className="sr-only">)</span>
    </>
  );
}
