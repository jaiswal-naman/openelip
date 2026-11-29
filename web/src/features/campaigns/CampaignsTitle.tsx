"use client";

import { useQuery } from "@tanstack/react-query";
import { SegmentMeter } from "@/components/charts/SegmentMeter";
import { LinkButton } from "@/components/ui/LinkButton";
import { StatTile, StatTiles } from "@/components/ui/StatTile";
import kit from "@/components/ui/kit.module.css";
import { applicationsQuery } from "@/features/applications/queries";
import { useApi } from "@/lib/api/context";
import { companyLine, summarize } from "./boardModel";
import { useBoardParams } from "./Board";
import { SparkleGlyph } from "./boardGlyphs";
import { boardQuery } from "./queries";
import styles from "./board.module.css";

/**
 * The head of the Applications page: eyebrow, title, lede and "See your matches", then three stat tiles counted from the
 * board and the application list the page loads below (the same queries, so nothing is asked twice). Until they arrive a tile
 * shows "…".
 */
export function CampaignsTitle() {
  const api = useApi();
  const { showClosed } = useBoardParams();
  const board = useQuery(boardQuery(api, showClosed));
  const applications = useQuery(applicationsQuery(api));
  const summary = board.data === undefined ? null : summarize(board.data);
  const waiting = summary?.waiting ?? 0;

  return (
    <>
      <header className={styles.head}>
        <div className={styles.headText}>
          <p className={`t-eyebrow ${styles.eyebrow}`}>Applications</p>
          <h1 className={`t-page ${styles.title}`}>Your campaigns</h1>
          <p className={styles.lead}>Your agents research and prepare each application. Nothing leaves without your approval, and you record every change of status yourself.</p>
        </div>
        <LinkButton href="/app/today?view=matches" variant="secondary" size="sm">
          <SparkleGlyph size={14} />
          See your matches
        </LinkButton>
      </header>

      <StatTiles label="Your campaigns in numbers">
        <div className={`${kit.stat} ${waiting > 0 ? styles.alert : ""}`}>
          <dt className={kit.statLabel}>Needs you</dt>
          <dd className={kit.statValue}>{summary === null ? "…" : waiting}</dd>
          {summary !== null && summary.open > 0 && (
            <dd className={kit.statSmall}>
              <SegmentMeter met={waiting} total={summary.open} label={`${waiting} of ${summary.open} open campaigns need you`} className={styles.hot} />
            </dd>
          )}
        </div>
        <StatTile label="Open campaigns" value={summary === null ? "…" : summary.open} small={summary !== null && summary.companies.length > 0 ? companyLine(summary.companies) : undefined} />
        <StatTile label="Applications recorded" value={applications.data === undefined ? "…" : applications.data.length} small="Recorded by you when you apply" />
      </StatTiles>
    </>
  );
}
