"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AnswersGlyph, RolesGlyph, TeamGlyph } from "@/components/icons/design";
import { Segmented } from "@/components/ui/Segmented";
import styles from "./desk.module.css";

// A shortlist and a role's intake belong to Roles, so they keep the Roles section current.
const SECTIONS = [
  { href: "/hire/roles", label: "Roles", icon: <RolesGlyph />, under: ["/hire/roles", "/hire/shortlist"] },
  { href: "/hire/answers", label: "Answers", icon: <AnswersGlyph />, under: ["/hire/answers"] },
  { href: "/hire/team", label: "Team", icon: <TeamGlyph />, under: ["/hire/team"] },
] as const;

/** The Roles / Answers / Team sub-nav (design .seg "Hiring sections"), the current one marked with aria-current. */
export function HiringNav() {
  const pathname = usePathname();
  return (
    <Segmented
      label="Hiring sections"
      items={SECTIONS.map((section) => ({
        href: section.href,
        label: (
          <>
            {section.icon}
            {section.label}
          </>
        ),
        current: section.under.some((prefix) => pathname.startsWith(prefix)),
      }))}
    />
  );
}

/** The head of a hiring page: HIRING, the title, then the lead line with the sub-nav at its right (design .hsub). */
export function HiringHead({ title, lead }: { title: string; lead: ReactNode }) {
  return (
    <header className={styles.head}>
      <p className={`t-eyebrow ${styles.eyebrow}`}>Hiring</p>
      <h1 className={styles.title}>{title}</h1>
      <div className={styles.hsub}>
        <div className={styles.lead}>{lead}</div>
        <HiringNav />
      </div>
    </header>
  );
}
