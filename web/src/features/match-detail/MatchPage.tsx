"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type Key, useState } from "react";
import { Button as AriaButton, Tab, TabList, TabPanel, Tabs } from "react-aria-components";
import { buttonClass } from "@/components/ui/buttonStyles";
import { CompanyBadge } from "@/components/ui/CompanyBadge";
import { LinkButton } from "@/components/ui/LinkButton";
import { segmentedClass } from "@/components/ui/Segmented";
import { StartCampaignButton } from "@/features/campaigns/StartCampaignButton";
import { ChatContext } from "@/features/chat/ChatContext";
import { locationText, safeHttpUrl } from "@/features/jobs/jobs";
import { DismissDialog } from "@/features/matches/DismissDialog";
import type { MatchData } from "@/features/matches/queries";
import { describeFailure } from "@/lib/api/problems";
import { LOCATION_UNKNOWN, MATCH_REASON_LABELS } from "@/lib/labels";
import { lineButton } from "./buttons";
import { ConstraintsTab } from "./ConstraintsTab";
import { Crumbs } from "./Crumbs";
import { EvidenceTab } from "./EvidenceTab";
import { BookmarkIcon, DocCheckIcon, ExternalIcon } from "./icons";
import { JobTextTab } from "./JobTextTab";
import { constraintCounts, defaultSelection, type MatchTab, numbered, requiredFit, requirementFromAddress, tabFromAddress } from "./model";
import { OverviewTab } from "./OverviewTab";
import styles from "./matchDetail.module.css";
import { useMatchFeedback } from "./useMatchFeedback";

/** Writes the view to the address without a request, a scroll or a focus change, so a reload or a shared link lands on it. */
function writeAddress(tab: MatchTab, requirementId: number | null) {
  const url = new URL(window.location.href);
  if (tab === "overview") url.searchParams.delete("tab");
  else url.searchParams.set("tab", tab);
  if (requirementId === null || tab === "overview" || tab === "constraints") url.searchParams.delete("req");
  else url.searchParams.set("req", String(requirementId));
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

/**
 * One match (design 04-match-detail; MAT-03, MAT-04, MAT-08): the job and its actions over four tabs. Overview shows one
 * meter segment per required item and the posting's facts; Evidence lists every requirement with the record's words for
 * the one selected; Job text marks that requirement in the posting; Constraints checks each hard constraint against what
 * the posting states. The tab and the selected requirement live in `?tab=` and `?req=`. Posting and resume text are shown
 * as text, never as markup (threat T-04-31). Nothing here sends anything outward: a campaign only starts on its button.
 */
export function MatchPage({ match }: { match: MatchData }) {
  const search = useSearchParams();
  const feedback = useMatchFeedback(match.decision_id, match.feedback);
  const items = numbered(match.evidence);
  const [tab, setTab] = useState<MatchTab>(() => tabFromAddress(search.get("tab")));
  const [selected, setSelected] = useState<number | null>(
    () => requirementFromAddress(search.get("req"), match.evidence) ?? defaultSelection(match.evidence),
  );
  const { job } = match;

  const fit = requiredFit(match.evidence);
  const checks = constraintCounts(match.constraint_checks);
  const closed = job.status === "closed";
  const applyUrl = safeHttpUrl(job.apply_url);
  const changed = match.reason_codes.includes("material_change");
  const company = job.company_name.trim() === "" ? "Company not stated" : job.company_name;
  const place = locationText(job);

  function go(next: MatchTab, requirementId: number | null = selected) {
    setTab(next);
    if (requirementId !== selected) setSelected(requirementId);
    writeAddress(next, requirementId);
  }

  function select(requirementId: number) {
    setSelected(requirementId);
    writeAddress(tab, requirementId);
  }

  const tabs: { id: MatchTab; label: string; count?: string }[] = [
    { id: "overview", label: "Overview", count: fit.total > 0 ? `${fit.met}/${fit.total}` : undefined },
    { id: "evidence", label: "Evidence", count: items.length > 0 ? String(items.length) : undefined },
    { id: "job", label: "Job text" },
    { id: "constraints", label: "Constraints", count: checks.total > 0 ? `${checks.verified}/${checks.total}` : undefined },
  ];

  return (
    <article className={styles.page}>
      <ChatContext jobId={job.id} company={job.company_name} />
      <Crumbs
        trail={[
          { href: "/app/today", label: "Today" },
          { href: "/app/today?view=matches", label: "Matches" },
        ]}
        here={company}
      />
      <div className={styles.head}>
        <p className={`t-eyebrow muted ${styles.eyebrow}`}>Match · Required items checked against your record</p>
        <h1 className={styles.h1}>{job.title}</h1>
        <div className={styles.who}>
          <CompanyBadge name={company} logoUrl={job.company_logo_url ?? undefined} />
          <b>{company}</b>
          {place !== LOCATION_UNKNOWN && <span>{place}</span>}
          <div className={styles.acts}>
            {!closed && <StartCampaignButton jobId={job.id} />}
            <LinkButton href={`/app/matches/${match.decision_id}/tailor`} size="md">
              <DocCheckIcon />
              Tailor resume
            </LinkButton>
            {!closed && applyUrl !== null && (
              <a
                href={applyUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className={lineButton("md")}
                aria-label={`View posting for ${job.title} (opens in a new tab)`}
              >
                <ExternalIcon />
                View posting
              </a>
            )}
            <AriaButton
              className={lineButton("md")}
              aria-pressed={feedback.isSaved}
              onPress={feedback.isPending ? undefined : feedback.toggleSave}
            >
              <BookmarkIcon />
              {feedback.isSaved ? "Saved" : "Save"}
            </AriaButton>
            {feedback.isDismissed ? (
              <span className={styles.dismissed}>
                <span className={styles.flag}>Dismissed from today</span>
                <AriaButton className={buttonClass("secondary", "md")} onPress={feedback.isPending ? undefined : feedback.undismiss}>
                  Undo
                </AriaButton>
              </span>
            ) : (
              <DismissDialog onDismiss={feedback.dismiss} isPending={feedback.isPending} />
            )}
          </div>
        </div>
        <p className={styles.lead}>{match.summary}</p>
      </div>

      {closed && (
        <p className={styles.banner}>
          <b>Closed</b>
          <span>This job has closed. It is kept here for your records.</span>
        </p>
      )}
      {changed && (
        <p className={styles.banner}>
          <b>{MATCH_REASON_LABELS.material_change}</b>
          <span>{match.change_note ?? "The posting changed."}</span>
        </p>
      )}
      {feedback.hasProposal && (
        <p role="status" className={styles.notice}>
          We suggested a change to your record. It changes nothing until you confirm it: see <Link href="/app/record">your record</Link>.
        </p>
      )}
      {feedback.error !== null && (
        <p role="alert" className={styles.problem}>
          {describeFailure(feedback.error)} Your choice was not saved.
        </p>
      )}

      <Tabs selectedKey={tab} onSelectionChange={(key: Key) => go(key as MatchTab)} className={styles.tabs}>
        <TabList aria-label="Match sections" className={`${segmentedClass.list} ${styles.tabList}`}>
          {tabs.map((entry) => (
            <Tab key={entry.id} id={entry.id} className={segmentedClass.item}>
              {entry.label}
              {entry.count !== undefined && <em className={styles.tabCount}>{entry.count}</em>}
            </Tab>
          ))}
        </TabList>
        <TabPanel id="overview" className={styles.panelArea}>
          <OverviewTab match={match} items={items} fit={fit} selected={selected} onOpen={(id) => go("evidence", id)} onAll={() => go("evidence")} />
        </TabPanel>
        <TabPanel id="evidence" className={styles.panelArea}>
          <EvidenceTab items={items} selected={selected} onSelect={select} onJobText={() => go("job")} />
        </TabPanel>
        <TabPanel id="job" className={styles.panelArea}>
          <JobTextTab match={match} items={items} selected={selected} onSelect={select} />
        </TabPanel>
        <TabPanel id="constraints" className={styles.panelArea}>
          <ConstraintsTab checks={match.constraint_checks} />
        </TabPanel>
      </Tabs>
    </article>
  );
}
