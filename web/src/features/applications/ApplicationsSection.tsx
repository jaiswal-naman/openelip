"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRightGlyph } from "@/components/icons/design";
import { CompanyBadge } from "@/components/ui/CompanyBadge";
import { DataTable } from "@/components/ui/DataTable";
import { LinkButton } from "@/components/ui/LinkButton";
import { ErrorState } from "@/components/ui/States";
import { Tag, type TagTone } from "@/components/ui/Tag";
import { LocalTime } from "@/components/ui/Viewer";
import { useApi } from "@/lib/api/context";
import { APPLICATION_STATUS_LABELS } from "@/lib/labels";
import { applicationsQuery, type ApplicationStatus } from "./queries";
import { RecordStatusMenu } from "./RecordStatusMenu";
import styles from "./applications.module.css";

const TONE: Record<ApplicationStatus, TagTone> = {
  applied: "neutral",
  interview: "accent",
  offer: "ok",
  rejected: "bad",
  no_response: "neutral",
};

const FileGlyph = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V4.5a1 1 0 0 1 1-1z" />
    <path d="M14 3.5V8h4M9 13h6M12 10v6" />
  </svg>
);

/**
 * The applications the person recorded (APP-01; design 08-applications-board "Applications"). None: one row that points at
 * the matches. Some: a table of the job, its status, the history behind it with times, and "Record status..." for the next one.
 * Only the person records a status; nothing is sent anywhere.
 */
export function ApplicationsSection() {
  const api = useApi();
  const applications = useQuery(applicationsQuery(api));

  if (applications.isPending || applications.isError || applications.data.length === 0) {
    return (
      <section aria-labelledby="applications-heading" className={`${styles.row} rise`} style={{ ["--rise-delay" as string]: "120ms" }}>
        <h2 id="applications-heading" className={styles.title}>
          Applications
        </h2>
        {applications.isPending ? (
          <p role="status" className="muted">
            Loading your applications…
          </p>
        ) : applications.isError ? (
          <ErrorState what="Could not load your applications." error={applications.error} onRetry={() => void applications.refetch()} />
        ) : (
          <div className={styles.empty}>
            <span className={styles.icon}>
              <FileGlyph />
            </span>
            <p>You have not recorded any applications. Open a match, tailor your resume and record when you apply.</p>
            <LinkButton href="/app/today?view=matches" variant="primary" size="sm">
              See your matches
              <ArrowRightGlyph size={14} />
            </LinkButton>
          </div>
        )}
      </section>
    );
  }

  return (
    <section aria-labelledby="applications-heading" className={`${styles.panel} rise`} style={{ ["--rise-delay" as string]: "120ms" }}>
      <h2 id="applications-heading" className={styles.title}>
        Applications
      </h2>
      <DataTable label="Recorded applications" maxHeight="360px">
        <thead>
          <tr>
            <th scope="col">Role</th>
            <th scope="col">Status</th>
            <th scope="col">History</th>
            <th scope="col">
              <span className="sr-only">Record status</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {applications.data.map((application) => {
            const company = application.company_name.trim() === "" ? "Company not stated" : application.company_name;
            return (
              <tr key={application.id}>
                <td>
                  <span className={styles.co}>
                    <CompanyBadge name={company} />
                    <span>
                      <span className={styles.role}>{application.job_title}</span>
                      <br />
                      <small className="muted">{company}</small>
                    </span>
                  </span>
                </td>
                <td>
                  <Tag tone={TONE[application.status]}>{APPLICATION_STATUS_LABELS[application.status]}</Tag>
                </td>
                <td>
                  <ol className={styles.history} aria-label={`History of ${application.job_title}`}>
                    {application.events.map((event, index) => (
                      <li key={`${event.status}-${index}`}>
                        {APPLICATION_STATUS_LABELS[event.status]}: <LocalTime iso={event.occurred_at} />
                      </li>
                    ))}
                  </ol>
                </td>
                <td>
                  <RecordStatusMenu applicationId={application.id} title={application.job_title} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </DataTable>
    </section>
  );
}
