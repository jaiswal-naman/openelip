import type { ReactNode } from "react";
import { SECTIONS, type SectionId, sectionNumber } from "./sections";
import styles from "./settings.module.css";

/** A card's heading (design .sh): the section's number in mono, its title, and a status tag after it when there is one (outside the
 * heading, so the heading names the card alone). */
export function CardHead({ id, aside }: { id: SectionId; aside?: ReactNode }) {
  const title = SECTIONS.find((item) => item.id === id)?.title;
  return (
    <div className={styles.cardHead}>
      <h2 className={styles.sh} id={`${id}-title`}>
        <span className={styles.snum} aria-hidden="true">
          {sectionNumber(id)}
        </span>
        {title}
      </h2>
      {aside}
    </div>
  );
}
