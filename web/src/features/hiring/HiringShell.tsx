"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Tag } from "@/components/ui/Tag";
import { useMembership } from "./api";
import { HiringNav } from "./HiringHead";
import { PauseBadge } from "./PauseBadge";
import styles from "./desk.module.css";

// The three designed pages draw their own head (HiringHead) in the narrow column; the others get a strip with the sub-nav.
const DESIGNED = ["/hire/roles", "/hire/answers", "/hire/team"];

/**
 * The hiring desk's frame: the content column, the org-wide pause badge, and on the pages with no design of their own (a
 * role's intake, a shortlist) a strip naming the organization (with the demo tag) beside the Roles / Answers / Team sub-nav.
 */
export function HiringShell({ children }: { children: ReactNode }) {
  const { membership } = useMembership();
  const pathname = usePathname();
  const designed = DESIGNED.includes(pathname);
  return (
    <div className={`container page ${designed ? "narrow" : ""}`}>
      {!designed && (
        <div className={styles.strip}>
          <p className="t-eyebrow">
            Hiring{membership ? ` · ${membership.name}` : ""}
            {membership?.is_synthetic && (
              <>
                {" "}
                <Tag>Demo (invented)</Tag>
              </>
            )}
          </p>
          <HiringNav />
        </div>
      )}
      {membership && <PauseBadge orgId={membership.id} />}
      {children}
    </div>
  );
}

/** The organization's name for a lead line, with the demo tag when its data is invented. */
export function OrgName({ name, synthetic }: { name: string; synthetic: boolean }) {
  return (
    <>
      <span className={styles.org}>{name}</span>
      {synthetic && <Tag>Demo (invented)</Tag>}
    </>
  );
}
