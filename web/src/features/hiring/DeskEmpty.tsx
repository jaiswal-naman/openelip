import { type ReactNode, useId } from "react";
import { LinkButton } from "@/components/ui/LinkButton";
import kit from "@/components/ui/kit.module.css";
import { PlusGlyph } from "./glyphs";
import styles from "./desk.module.css";

/** Two speech cards: answers (design 21-hiring-answers). */
function AnswersArt() {
  return (
    <svg className={styles.art} viewBox="0 0 120 92" width="120" height="92" fill="none" aria-hidden="true" focusable="false">
      <rect className={styles.eCard} x="10" y="10" width="72" height="46" rx="14" />
      <path className={styles.eCard} d="M26 56v14l14-14" strokeLinejoin="round" />
      <rect className={styles.eB1} x="24" y="24" width="40" height="6" rx="3" />
      <rect className={styles.eB2} x="24" y="36" width="26" height="6" rx="3" />
      <rect className={styles.eAcc} x="52" y="34" width="58" height="40" rx="13" />
      <path className={styles.eAcc} d="M96 74v12l-12-12" strokeLinejoin="round" />
      <circle className={styles.eD1} cx="70" cy="54" r="3" />
      <circle className={styles.eD2} cx="81" cy="54" r="3" />
      <circle className={styles.eD3} cx="92" cy="54" r="3" />
    </svg>
  );
}

/** A person between a teammate and an empty seat: the team (design 22-hiring-team). */
function TeamArt() {
  return (
    <svg className={styles.art} viewBox="0 0 120 92" width="120" height="92" fill="none" aria-hidden="true" focusable="false">
      <circle className={styles.eAcc} cx="60" cy="40" r="26" />
      <circle className={`${styles.eCard} ${styles.eLn}`} cx="60" cy="33" r="8" strokeWidth="2" />
      <path className={styles.eLn} d="M46 56c2-7 7.5-11 14-11s12 4 14 11" strokeWidth="2" strokeLinecap="round" />
      <circle className={styles.eCard} cx="20" cy="56" r="15" />
      <circle className={styles.eB2} cx="20" cy="52" r="5" />
      <path className={styles.eGl} d="M12 65c1.5-4 4.5-6 8-6s6.5 2 8 6" strokeWidth="2" strokeLinecap="round" />
      <circle className={styles.eCard} cx="100" cy="56" r="15" strokeDasharray="3 3" />
      <path className={styles.eLn2} d="M100 50v12M94 56h12" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** The illustrated empty state of the hiring desk (design .empty): art, one sentence, an optional line and one action. */
export function DeskEmpty({ art, title, children, action }: { art: "answers" | "team"; title: string; children?: ReactNode; action?: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={`${kit.panel} rise`} style={{ ["--rise-delay" as string]: "60ms" }}>
      <div className={styles.empty}>
        {art === "answers" ? <AnswersArt /> : <TeamArt />}
        <h2 id={id}>{title}</h2>
        {children && <p>{children}</p>}
        {action}
      </div>
    </section>
  );
}

/** "Create your organization on the Roles page first." with Set up your hiring desk (design 21 and 22, not set up). */
export function NotSetUp({ art }: { art: "answers" | "team" }) {
  return (
    <DeskEmpty
      art={art}
      title="Create your organization on the Roles page first."
      action={
        <LinkButton href="/hire/roles" variant="primary" size="sm">
          <PlusGlyph />
          Set up your hiring desk
        </LinkButton>
      }
    />
  );
}
