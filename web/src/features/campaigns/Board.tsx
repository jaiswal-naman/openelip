"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { CSSProperties } from "react";
import { CompanyBadge } from "@/components/ui/CompanyBadge";
import { DataTable } from "@/components/ui/DataTable";
import { LinkButton } from "@/components/ui/LinkButton";
import { Segmented } from "@/components/ui/Segmented";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Tag } from "@/components/ui/Tag";
import { LocalTime } from "@/components/ui/Viewer";
import { useApi } from "@/lib/api/context";
import { AGENT_ROLE_LABELS, CAMPAIGN_STAGE_LABELS, CLOSED_REASON_LABELS } from "@/lib/labels";
import { companyName, needsYou, orderedColumns, type Stage } from "./boardModel";
import { BoardGlyph, ListGlyph } from "./boardGlyphs";
import { CampaignCard } from "./CampaignCard";
import { type BoardCard, boardQuery, type BoardColumn } from "./queries";
import styles from "./board.module.css";

export type BoardView = "board" | "list";

/** The view and Show closed are URL state (`?view=list`, `?closed=1`), so a link or the back button lands on the same view. */
export function useBoardParams() {
  const params = useSearchParams();
  return { view: (params.get("view") === "list" ? "list" : "board") as BoardView, showClosed: params.get("closed") === "1", params };
}

function columnLabel(column: BoardColumn): string {
  const n = column.total ?? column.campaigns.length;
  return `${CAMPAIGN_STAGE_LABELS[column.stage]}, ${n === 0 ? "none" : n === 1 ? "1 campaign" : `${n} campaigns`}`;
}

/**
 * The campaigns (design 08-applications-board): a Board/List switch and Show closed over either the stage columns, Needs you
 * first and widest, or one table of the same cards. Empty stages say "Nothing here" on the board and are named in one line
 * under the list.
 */
export function Board() {
  const api = useApi();
  const router = useRouter();
  const path = usePathname();
  const { view, showClosed, params } = useBoardParams();
  const board = useQuery(boardQuery(api, showClosed));

  const href = (name: string, value: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (value === null) next.delete(name);
    else next.set(name, value);
    const query = next.toString();
    return query === "" ? path : `${path}?${query}`;
  };

  const bar = (
    <div className={styles.bar}>
      <h2 id="board-heading" className={styles.secTitle}>
        Campaigns
      </h2>
      <Segmented
        label="View"
        items={[
          {
            href: href("view", null),
            label: (
              <>
                <BoardGlyph />
                Board
              </>
            ),
            current: view === "board",
          },
          {
            href: href("view", "list"),
            label: (
              <>
                <ListGlyph />
                List
              </>
            ),
            current: view === "list",
          },
        ]}
      />
      <button type="button" className={styles.toggle} aria-pressed={showClosed} onClick={() => router.replace(href("closed", showClosed ? null : "1"), { scroll: false })}>
        <i className={styles.switch} aria-hidden="true" />
        Show closed
      </button>
    </div>
  );

  let body;
  if (board.isPending) body = <BoardSkeleton />;
  else if (board.isError) body = <ErrorState what="Could not load your campaigns." error={board.error} onRetry={() => void board.refetch()} />;
  else {
    const columns = orderedColumns(board.data);
    const total = columns.reduce((sum, column) => sum + column.campaigns.length, 0);
    if (total === 0)
      body = (
        <EmptyState action={<LinkButton href="/app/today?view=matches" size="sm">See your matches</LinkButton>}>
          {showClosed ? "No campaigns yet, open or closed." : "No campaigns yet."} Open a match and press Start campaign, and the agents research the company and prepare your application for your approval.
        </EmptyState>
      );
    else body = view === "list" ? <CampaignList columns={columns} /> : <Kanban columns={columns} />;
  }

  return (
    <section aria-labelledby="board-heading" className={styles.boardSection}>
      {bar}
      {body}
    </section>
  );
}

function Kanban({ columns }: { columns: BoardColumn[] }) {
  return (
    <div className={styles.boardWrap}>
      <div className={styles.board} data-wide={columns.length > 6 || undefined} style={{ ["--k-rest" as string]: String(Math.max(1, columns.length - 1)) } as CSSProperties}>
        {columns.map((column, index) => {
          const shown = column.campaigns.length;
          const total = column.total ?? shown;
          return (
            <section
              key={column.stage}
              aria-label={columnLabel(column)}
              className={`${styles.column} rise`}
              data-hot={column.stage === "needs_you" || undefined}
              style={{ ["--rise-delay" as string]: `${index * 50}ms` }}
            >
              <h3 className={styles.colHead}>
                <i className={styles.dot} data-stage={column.stage} aria-hidden="true" />
                {CAMPAIGN_STAGE_LABELS[column.stage]}
                <em>{total}</em>
              </h3>
              {shown === 0 ? (
                <div className={styles.empty}>Nothing here</div>
              ) : (
                <ul className={styles.cards}>
                  {column.campaigns.map((card) => (
                    <li key={card.id}>
                      <CampaignCard card={card} stage={column.stage} />
                    </li>
                  ))}
                </ul>
              )}
              {total > shown && (
                <p className={styles.more}>
                  The {shown} most recently closed of {total}.
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** The list's stage words: the stage, with "Needs you" when an approval waits on a later stage, or why a closed one closed. */
function stageText(card: BoardCard, stage: Stage, waiting: boolean): string {
  const name = CAMPAIGN_STAGE_LABELS[stage];
  if (stage === "closed" && card.closed_reason !== null) return `${name} · ${CLOSED_REASON_LABELS[card.closed_reason] ?? card.closed_reason}`;
  return waiting && stage !== "needs_you" ? `${name} · Needs you` : name;
}

function CampaignList({ columns }: { columns: BoardColumn[] }) {
  const rows = columns.flatMap((column) => column.campaigns.map((card) => ({ card, stage: column.stage })));
  const empty = columns.filter((column) => column.campaigns.length === 0).map((column) => CAMPAIGN_STAGE_LABELS[column.stage]);
  const closed = columns.find((column) => column.stage === "closed");
  return (
    <section aria-label="Campaigns as a list" className={`${styles.listPanel} rise`}>
      <DataTable label="Campaigns" maxHeight="560px">
        <thead>
          <tr>
            <th scope="col">Role</th>
            <th scope="col">Stage</th>
            <th scope="col">Latest</th>
            <th scope="col">Last activity</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ card, stage }) => {
            const company = companyName(card.company_name);
            const waiting = needsYou(card, stage);
            return (
              <tr key={card.id}>
                <td>
                  <span className={styles.co}>
                    <CompanyBadge name={company} logoUrl={card.company_logo_url ?? undefined} />
                    <span>
                      <Link className={styles.roleLink} href={`/app/campaigns/${card.id}`}>
                        {card.title}
                      </Link>
                      <br />
                      <small className="muted">{company}</small>
                    </span>
                  </span>
                </td>
                <td>
                  <Tag tone={waiting ? "bad" : "neutral"}>{stageText(card, stage, waiting)}</Tag>
                </td>
                <td>{card.next_step === null ? "" : `${AGENT_ROLE_LABELS[card.next_step.agent_role] ?? card.next_step.agent_role}: ${card.next_step.text}`}</td>
                <td className="muted">{card.last_activity_at === null ? "" : <LocalTime iso={card.last_activity_at} />}</td>
              </tr>
            );
          })}
        </tbody>
      </DataTable>
      {empty.length > 0 && <p className={styles.note}>Nothing in {empty.join(", ")}.</p>}
      {closed !== undefined && (closed.total ?? 0) > closed.campaigns.length && (
        <p className={styles.note}>
          Showing the {closed.campaigns.length} most recently closed of {closed.total}.
        </p>
      )}
    </section>
  );
}

function BoardSkeleton() {
  return (
    <div className={styles.boardWrap} role="status" aria-label="Loading your campaigns">
      <div className={styles.board}>
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className={styles.column} data-hot={index === 0 || undefined}>
            <div className={styles.empty} />
          </div>
        ))}
      </div>
    </div>
  );
}
