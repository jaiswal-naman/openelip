import Link from "next/link";
import { CheckGlyph } from "@/components/icons/design";
import { ExternalLinkIcon } from "@/components/icons/icons";
import { CompanyBadge } from "@/components/ui/CompanyBadge";
import { Tag } from "@/components/ui/Tag";
import { LocalTime } from "@/components/ui/Viewer";
import { arrangementsText, companyName, locationText, safeHttpUrl, sourceLabel, unplacedWords } from "./jobs";
import styles from "./jobs.module.css";
import type { Job } from "./types";

/**
 * One result (design 06 .jc). It carries no fit claim: it says what the posting says, where it is, which board it came from
 * and when it was last seen open (IDX-05). Every word of posting text is a React text node, never markup.
 */
export function JobCard({ job }: { job: Job }) {
  const applyUrl = safeHttpUrl(job.apply_url);
  const words = unplacedWords(job);
  const company = companyName(job.company_name);
  const place = words === null ? locationText(job) : `${locationText(job)} · Posting says: ${words}`;
  const remote = job.work_arrangements.includes("remote");
  return (
    <li className={styles.jc}>
      <div className={styles.jtop}>
        <CompanyBadge name={company} logoUrl={job.company_logo_url ?? undefined} />
        <div className={styles.jm}>
          <h2 className={styles.jt}>
            <Link href={`/jobs/${job.id}`}>{job.title}</Link>
          </h2>
          <p className={styles.meta} title={place}>
            <b>{company}</b> · <span>{locationText(job)}</span>
            {words !== null && (
              <>
                {" · "}
                <span>Posting says: {words}</span>
              </>
            )}
          </p>
        </div>
        <Tag tone={remote ? "accent" : "neutral"}>{arrangementsText(job.work_arrangements)}</Tag>
      </div>
      <div className={styles.jbot}>
        <Tag>
          <span className="sr-only">Source: </span>
          {sourceLabel(job.source.ats)}
        </Tag>
        <span className={styles.vt}>
          <CheckGlyph size={12} />
          <span>
            Verified open <LocalTime iso={job.last_verified_at} />
          </span>
        </span>
        {applyUrl === null ? (
          <span className={styles.nolink}>No link in the posting</span>
        ) : (
          <a
            href={applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.vbtn}
            aria-label={`View posting for ${job.title} (opens in a new tab)`}
          >
            <ExternalLinkIcon />
          </a>
        )}
      </div>
    </li>
  );
}
