"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { CompanyBadge } from "@/components/ui/CompanyBadge";
import { AiOffNotice, EmptyState, ErrorState } from "@/components/ui/States";
import { lineButton } from "@/features/match-detail/buttons";
import { Crumbs } from "@/features/match-detail/Crumbs";
import { DocIcon, DownloadIcon } from "@/features/match-detail/icons";
import { useApi } from "@/lib/api/context";
import { isFailure } from "@/lib/api/errors";
import { describeFailure } from "@/lib/api/problems";
import { DISCARD_REASON_LABELS } from "@/lib/labels";
import { EditCard } from "./EditCard";
import { PacketSection } from "./PacketSection";
import { fileUrl, type TailoredView, tailoredForJobQuery, useDecide, useRequestTailoring } from "./queries";
import shared from "@/features/match-detail/matchDetail.module.css";
import styles from "./tailor.module.css";

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
export const EDITS_SHOWN = 4; // two rows of edit cards; the rest are behind "Show more", so the page stays one screen tall

type Header = { title: string; company: string; logoUrl?: string; matchHref: string };

function tally(view: TailoredView) {
  const approved = view.edits.filter((edit) => edit.decision === "approved").length;
  const rejected = view.edits.filter((edit) => edit.decision === "rejected").length;
  const undecided = view.edits.filter((edit) => edit.decision === "pending").length;
  return { approved, rejected, undecided };
}

/** "0 approved edits are used. 2 undecided are left out." Rejected edits are named too when there are any. */
export function exportLine(view: TailoredView): string {
  const { approved, rejected, undecided } = tally(view);
  const parts = [`${plural(approved, "approved edit is", "approved edits are")} used.`];
  if (undecided > 0) parts.push(`${undecided} undecided ${undecided === 1 ? "is" : "are"} left out.`);
  if (rejected > 0) parts.push(`${rejected} rejected ${rejected === 1 ? "is" : "are"} left out.`);
  if (undecided === 0 && rejected === 0) parts.push("None are left out.");
  return parts.join(" ");
}

/**
 * The tailoring page for one job (design 05-tailor-resume; TLR-01 to TLR-03, APP-02): the job and the count of edits at the
 * top, a card per verified edit with Approve and Reject, then the export and the application packet. Nothing changes in the
 * resume until the person approves an edit, and nothing is sent anywhere.
 */
export function TailorView({ jobId, header }: { jobId: number; header?: Header }) {
  const api = useApi();
  const tailored = useQuery(tailoredForJobQuery(api, jobId));
  const ready = tailored.data?.status === "ready" ? tailored.data : null;
  return (
    <div className={`${shared.tailor} ${styles.sheet}`}>
      {header && <Crumbs trail={[{ href: "/app/today", label: "Today" }, { href: header.matchHref, label: header.company.trim() || "Match" }]} here="Tailor resume" />}
      <div className={styles.top}>
        {header && (
          <div className={styles.ttl}>
            <p className={`t-eyebrow muted ${shared.eyebrow}`}>Tailor your resume</p>
            <h1 className={shared.h1}>{header.title}</h1>
            <div className={shared.who}>
              <CompanyBadge name={header.company} logoUrl={header.logoUrl} />
              <b>{header.company.trim() === "" ? "Company not stated" : header.company}</b>
            </div>
          </div>
        )}
        {ready !== null && <Summary view={ready} />}
      </div>
      <TailorBody jobId={jobId} />
    </div>
  );
}

/** The counts of the edits (design `.sum`): proposed, undecided (red while any wait), approved, discarded, and one segment each. */
function Summary({ view }: { view: TailoredView }) {
  const { approved, rejected, undecided } = tally(view);
  const reasons = Object.entries(view.discarded_by_reason).filter(([, count]) => count > 0);
  return (
    <section aria-labelledby="edits-heading" className={`${styles.sum} rise`}>
      <h2 id="edits-heading" className={styles.sumTitle}>
        {plural(view.edits.length, "edit", "edits")} proposed. {view.discarded_count} discarded before you saw them
      </h2>
      <p className={styles.sumSub}>Nothing changes in your resume until you approve it</p>
      <dl className={styles.sm}>
        <div>
          <dt>Edits proposed</dt>
          <dd>{view.edits.length}</dd>
        </div>
        <div data-hot={undecided > 0 || undefined}>
          <dt>Undecided</dt>
          <dd>
            {undecided > 0 && <i className={styles.dotr} aria-hidden="true" />}
            {undecided}
          </dd>
        </div>
        <div>
          <dt>Approved edits</dt>
          <dd>{approved}</dd>
        </div>
        <div>
          <dt>Discarded</dt>
          <dd>{view.discarded_count}</dd>
        </div>
      </dl>
      {view.edits.length > 0 && (
        <>
          <div
            className={styles.dmeter}
            role="img"
            aria-label={`${approved} approved, ${rejected} rejected, ${undecided} undecided of ${plural(view.edits.length, "edit", "edits")}`}
          >
            {view.edits.map((edit) => (
              <i key={edit.id} data-d={edit.decision === "approved" ? "ap" : edit.decision === "rejected" ? "rj" : "un"} />
            ))}
          </div>
          <p className={shared.legend}>
            <i data-v="ap" aria-hidden="true" />
            approved
            <i data-v="rj" aria-hidden="true" />
            rejected
            <i data-v="none" aria-hidden="true" />
            undecided
          </p>
        </>
      )}
      {reasons.length > 0 && (
        <details className={styles.why}>
          <summary>Why were {view.discarded_count === 1 ? "it" : "they"} discarded?</summary>
          <ul>
            {reasons.map(([code, count]) => (
              <li key={code}>
                {DISCARD_REASON_LABELS[code] ?? code}: {count}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

/** Request, wait, retry, or the ready edits. */
function TailorBody({ jobId }: { jobId: number }) {
  const api = useApi();
  const tailored = useQuery(tailoredForJobQuery(api, jobId));
  const request = useRequestTailoring(jobId);

  if (tailored.isPending) {
    return (
      <p role="status" className={styles.wait}>
        Loading your tailored resume.
      </p>
    );
  }
  if (tailored.isError) return <ErrorState what="Could not load your tailored resume." error={tailored.error} onRetry={() => void tailored.refetch()} />;
  const data = tailored.data;

  const requestProblem = request.error;
  const notice = isFailure(requestProblem, "ai_disabled") ? (
    <AiOffNotice />
  ) : isFailure(requestProblem, "consent_required") ? (
    <p role="alert" className={styles.problem}>
      Agree to AI processing first. <a href="/app/settings?section=privacy">Review and agree</a>.
    </p>
  ) : requestProblem ? (
    <p role="alert" className={styles.problem}>
      {isFailure(requestProblem, "conflict") && requestProblem.details.state === "no_resume"
        ? "Upload a resume first: tailoring needs facts taken from it."
        : describeFailure(requestProblem)}{" "}
      No resume was tailored.
    </p>
  ) : null;

  if (data === null) {
    return (
      <section className={styles.card} aria-label="Tailor your resume">
        <p className={styles.bodyt}>Tailoring reorders and trims your resume to fit this job, using only what your record already says. You approve every edit.</p>
        <div className={styles.row}>
          <Button variant="primary" isPending={request.isPending} onPress={() => request.mutate()}>
            Tailor my resume
          </Button>
        </div>
        {notice}
      </section>
    );
  }
  if (data.status === "generating") {
    return (
      <p role="status" className={styles.wait}>
        Tailoring your resume for {data.job_title}...
      </p>
    );
  }
  if (data.status === "failed") {
    return (
      <section className={styles.card} aria-label="Tailor your resume">
        <p role="alert" className={styles.problem}>
          Your resume could not be tailored this time.
        </p>
        <div className={styles.row}>
          <Button variant="primary" isPending={request.isPending} onPress={() => request.mutate()}>
            Try again
          </Button>
        </div>
        {notice}
      </section>
    );
  }
  return <ReadyView jobId={jobId} view={data} />;
}

function ReadyView({ jobId, view }: { jobId: number; view: TailoredView }) {
  const decide = useDecide(jobId, view.id);
  const [pdfProblem, setPdfProblem] = useState<"unsupported" | "failed" | null>(null);
  const [showAll, setShowAll] = useState(false);
  const everyEditDiscarded = view.edits.length === 0 && view.discarded_count > 0;
  const shown = showAll ? view.edits : view.edits.slice(0, EDITS_SHOWN);
  const hidden = view.edits.length - shown.length;

  async function downloadPdf() {
    setPdfProblem(null);
    try {
      const response = await fetch(fileUrl(view.id, "pdf"), { credentials: "same-origin" });
      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null);
        const text = JSON.stringify(body);
        setPdfProblem(response.status === 422 && text.includes("pdf_unsupported_characters") ? "unsupported" : "failed");
        return;
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `tailored-resume-job-${jobId}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setPdfProblem("failed");
    }
  }

  return (
    <>
      {everyEditDiscarded ? (
        <EmptyState>Every proposed edit added something your record does not contain, so none are shown. Your resume is unchanged.</EmptyState>
      ) : view.edits.length === 0 ? (
        <EmptyState>No edits were proposed. Your resume is unchanged.</EmptyState>
      ) : (
        <>
          <ul className={styles.edits} aria-label="Proposed edits">
            {shown.map((edit, index) => (
              <EditCard
                key={edit.id}
                edit={edit}
                delay={120 + index * 60}
                error={decide.variables?.edit_id === edit.id ? decide.error : null}
                isPending={decide.isPending && decide.variables?.edit_id === edit.id}
                onDecide={(decision) => decide.mutate({ edit_id: edit.id, decision })}
              />
            ))}
          </ul>
          {hidden > 0 && (
            <div className={styles.more}>
              <Button onPress={() => setShowAll(true)}>Show {plural(hidden, "more edit", "more edits")}</Button>
            </div>
          )}
        </>
      )}

      <div className={styles.split}>
        <section aria-labelledby="export-heading" className={`${styles.card} rise`} style={{ ["--rise-delay" as string]: "240ms" }}>
          <div className={styles.cardHead}>
            <h2 id="export-heading" className={styles.cardTitle}>
              Export your resume
            </h2>
            <span className={styles.exico}>
              <DownloadIcon />
            </span>
          </div>
          <p className={styles.bodyt}>{exportLine(view)}</p>
          <div className={styles.acts}>
            <button type="button" className={lineButton("md")} onClick={() => void downloadPdf()}>
              <DocIcon />
              Export PDF
            </button>
            <a href={fileUrl(view.id, "docx")} download className={lineButton("md")}>
              <DocIcon />
              Export DOCX
            </a>
          </div>
          {pdfProblem === "unsupported" && (
            <p role="alert" className={styles.problem}>
              This resume has characters the PDF cannot hold. Export the DOCX instead.
            </p>
          )}
          {pdfProblem === "failed" && (
            <p role="alert" className={styles.problem}>
              The PDF could not be made. Try again, or export the DOCX.
            </p>
          )}
        </section>
        <PacketSection jobId={jobId} tailoredId={view.id} />
      </div>
    </>
  );
}
