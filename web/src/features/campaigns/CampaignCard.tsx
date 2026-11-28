import Link from "next/link";
import { CompanyBadge } from "@/components/ui/CompanyBadge";
import { CrewMark } from "@/components/ui/CrewPlate";
import { Tag } from "@/components/ui/Tag";
import { LocalTime } from "@/components/ui/Viewer";
import { AGENT_ROLE_LABELS, CLOSED_REASON_LABELS, PAUSE_LABELS } from "@/lib/labels";
import { companyName, needsYou, type Stage } from "./boardModel";
import { ClockGlyph } from "./boardGlyphs";
import type { BoardCard } from "./queries";
import styles from "./board.module.css";

/**
 * One campaign on the board (design .kc): the company with its badge and flags, the role (the link, stretched over the whole
 * card), who has the next step and what it is, and when anything last happened.
 */
export function CampaignCard({ card, stage }: { card: BoardCard; stage: Stage }) {
  const company = companyName(card.company_name);
  const waiting = needsYou(card, stage);
  const flags = card.from_introduction || card.pause_reason !== null || waiting || card.closed_reason !== null;
  return (
    <article className={styles.card} aria-label={`${card.title} at ${company}`}>
      <span className={styles.cardTop}>
        <CompanyBadge name={company} logoUrl={card.company_logo_url ?? undefined} />
        <b>{company}</b>
        {flags && (
          <span className={styles.tags}>
            {card.from_introduction && <Tag>From an introduction</Tag>}
            {card.pause_reason !== null && <Tag tone="warn">{PAUSE_LABELS[card.pause_reason]}</Tag>}
            {waiting && <Tag tone="bad">Needs you</Tag>}
            {card.closed_reason !== null && <Tag>{CLOSED_REASON_LABELS[card.closed_reason] ?? "Closed"}</Tag>}
          </span>
        )}
      </span>
      <h4 className={styles.cardTitle}>
        <Link href={`/app/campaigns/${card.id}`}>{card.title}</Link>
      </h4>
      {card.next_step !== null && (
        <p className={styles.op}>
          <CrewMark role={card.next_step.agent_role} />
          <span>
            <b>{AGENT_ROLE_LABELS[card.next_step.agent_role] ?? card.next_step.agent_role}</b> · {card.next_step.text}
          </span>
        </p>
      )}
      {card.last_activity_at !== null && (
        <p className={styles.foot}>
          <ClockGlyph />
          <span>
            Last activity <LocalTime iso={card.last_activity_at} />
          </span>
        </p>
      )}
    </article>
  );
}
