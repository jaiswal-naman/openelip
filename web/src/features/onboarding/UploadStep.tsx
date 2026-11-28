"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type DragEvent, type ReactNode, useState } from "react";
import { FileTrigger } from "react-aria-components";
import { ArrowRightGlyph, CheckGlyph } from "@/components/icons/design";
import { Button } from "@/components/ui/Button";
import { ErrorState, ProgressLine } from "@/components/ui/States";
import { Tag } from "@/components/ui/Tag";
import { useAiConsent } from "@/features/consent/useAiConsent";
import { authKeys } from "@/features/auth/queries";
import { documentQuery, uploadDocument } from "@/features/record/api";
import { AiOffNotice, type AiOffReason } from "@/features/record/AiOffNotice";
import { HiddenTextPanel } from "@/features/record/HiddenTextPanel";
import { useApi } from "@/lib/api/context";
import { describeFailure, problemOf } from "@/lib/api/problems";
import { ArrowLeftGlyph, DocumentGlyph, UploadGlyph } from "./glyphs";
import styles from "./onboarding.module.css";

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_LABEL = "10 MB";
const ACCEPT = [".pdf", ".docx", "application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
const POLL_MS = 2000; // the API asks for 2 seconds between polls (Retry-After on an unfinished document)

/** What the browser can check before sending. The API checks the real bytes, so this is only to save a wait. */
function precheck(file: File): string | null {
  if (!/\.(pdf|docx)$/i.test(file.name)) return "Choose a PDF or a DOCX file.";
  if (file.size === 0) return "That file is empty. Choose a PDF or a DOCX file.";
  if (file.size > MAX_BYTES) return `That file is over ${MAX_LABEL}. Choose a smaller PDF or DOCX.`;
  return null;
}

type Props = {
  /** The resume being read, from the address, so a reload keeps polling instead of uploading again. */
  documentId: string | null;
  /** Called with the id of the document just queued, or null to start again with another file. */
  onDocumentChange: (documentId: string | null) => void;
  /** The facts are ready to review. */
  onDone: (documentId: string) => void;
  /** Carry on without a resume. */
  onSkip: () => void;
  /** Back to the step before. */
  onBack?: () => void;
  pollMs?: number;
};

/**
 * Step 3 (design 00-onboarding-03-resume-read): upload a PDF or DOCX and watch it being read (FRONTEND_UI 3.2). The API reports `queued` or `running` while the
 * worker reads the text and extracts the facts, and that is all it knows, so that is all this says: no percentage, no
 * stage it cannot see. Needs the AI processing consent and a configured model; when either is missing it says which.
 */
export function UploadStep({ documentId, onDocumentChange, onDone, onSkip, onBack, pollMs = POLL_MS }: Props) {
  const api = useApi();
  const queryClient = useQueryClient();
  const ai = useAiConsent();
  const [refused, setRefused] = useState<string | null>(null);
  const [off, setOff] = useState<AiOffReason | null>(null);

  const upload = useMutation({
    mutationFn: (file: File) => uploadDocument(api, file),
    onSuccess: (queued) => onDocumentChange(queued.id),
    onError: (error) => {
      const problem = problemOf(error);
      if (problem.kind === "payload_too_large") setRefused(`That file is over ${MAX_LABEL}. Choose a smaller PDF or DOCX.`);
      else if (problem.kind === "unsupported_media_type") setRefused("This is not a PDF or a DOCX. Choose a PDF or a DOCX file.");
      else if (problem.kind === "ai_disabled") setOff("ai_disabled");
      else if (problem.kind === "consent_required") {
        setOff(problem.reason === "providers_changed" ? "providers_changed" : "consent_required");
        void queryClient.invalidateQueries({ queryKey: authKeys.me }); // the agreement is not what this page thought
      } else setRefused(describeFailure(error));
    },
  });

  const reading = useQuery({
    ...documentQuery(api, documentId ?? ""),
    enabled: documentId !== null,
    // keep asking until it is read or has failed; a call that itself failed is shown with Retry, not hammered every few seconds
    refetchInterval: (query) => (query.state.status === "error" || ["succeeded", "failed"].includes(query.state.data?.status ?? "") ? false : pollMs),
  });

  function pick(file: File | undefined) {
    if (!file) return;
    const problem = precheck(file);
    setRefused(problem);
    setOff(null);
    if (problem === null) upload.mutate(file);
  }

  function drop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    pick(event.dataTransfer.files[0]);
  }

  const back = onBack ? (
    <Button onPress={onBack}>
      <ArrowLeftGlyph size={14} />
      Back
    </Button>
  ) : (
    <span />
  );

  const gateReason: AiOffReason | null = off ?? (ai.gate === "ready" || ai.gate === "loading" ? null : ai.gate);
  if (gateReason !== null && documentId === null) {
    return (
      <>
        <AiOffNotice reason={gateReason} reviewHref="/onboarding?step=consent" />
        <div className={styles.navrow}>
          {back}
          <Button variant="primary" onPress={onSkip}>
            Continue without a resume
            <ArrowRightGlyph size={14} />
          </Button>
        </div>
      </>
    );
  }

  const status = reading.data?.status;
  const name = reading.data?.original_filename ?? "your resume";

  if (documentId === null) {
    return (
      <>
        <section className={`${styles.panel} rise`} style={{ ["--rise-delay" as string]: "60ms" }} aria-label="Upload your resume">
          <div className={styles.drop} onDragOver={(event) => event.preventDefault()} onDrop={drop}>
            <span className={styles.fileMark}>
              <UploadGlyph size={20} />
            </span>
            <div className={styles.fileText}>
              <FileTrigger acceptedFileTypes={ACCEPT} onSelect={(files) => pick(files?.[0])}>
                <Button variant="primary" isPending={upload.isPending}>
                  Choose a PDF or DOCX, up to {MAX_LABEL}
                </Button>
              </FileTrigger>
              <p className="muted t-small">
                or drop the file here. Text a person cannot see on the page is removed, and you are shown what it said.
              </p>
            </div>
          </div>
          <p role="status" className="sr-only">
            {upload.isPending ? "Uploading your resume." : ""}
          </p>
          {refused && (
            <p role="alert" className={styles.problem}>
              {refused}
            </p>
          )}
        </section>
        <div className={styles.navrow}>
          {back}
          <Button onPress={onSkip}>Skip this step</Button>
        </div>
      </>
    );
  }

  if (reading.isError) {
    return (
      <>
        <ErrorState what="Could not check how your resume is going." error={reading.error} onRetry={() => void reading.refetch()} />
        <div className={styles.navrow}>{back}</div>
      </>
    );
  }

  if (status === undefined || status === "queued" || status === "running") {
    return (
      <>
        <section className={`${styles.panel} rise`} aria-label="Resume being read">
          <FileRow name={reading.data?.original_filename ?? "Your resume"} tag={<Tag>{status === "running" ? "Reading" : "Queued"}</Tag>}>
            <span role="status">
              {status === "running" ? "Reading text and extracting facts." : status === "queued" ? "Waiting to start. Your resume is queued." : "Checking how your resume is going."}
            </span>
          </FileRow>
          <ProgressLine active />
          <p className="muted t-small">This usually takes under a minute. You can stay on this page.</p>
        </section>
        <div className={styles.navrow}>{back}</div>
      </>
    );
  }

  if (status === "failed") {
    return (
      <>
        <section className={`${styles.panel} rise`} aria-label="Resume not read">
          <FileRow name={reading.data?.original_filename ?? "Your resume"} tag={<Tag tone="bad">Not read</Tag>}>
            <span>We could not read this file.</span>
          </FileRow>
          <p role="alert" className={styles.problem}>
            {reading.data?.message ?? "We could not read this file. Try another one."}
          </p>
          <div className={styles.row}>
            <Button variant="primary" onPress={() => onDocumentChange(null)}>
              Choose another file
            </Button>
            <Button onPress={onSkip}>Skip this step</Button>
          </div>
        </section>
        <div className={styles.navrow}>{back}</div>
      </>
    );
  }

  const facts = reading.data?.facts ?? { kept: 0, unverified: 0, to_review: 0 };
  const found = facts.kept + facts.unverified;
  const toReview = Math.min(facts.to_review, found);
  return (
    <>
      <section className={`${styles.panel} rise`} style={{ ["--rise-delay" as string]: "60ms" }} aria-label="Resume read">
        <FileRow
          name={reading.data?.original_filename ?? "Your resume"}
          tag={
            <Tag tone="ok" icon={<CheckGlyph size={12} />}>
              Read
            </Tag>
          }
        >
          <span role="status">
            Read {name}: {found} facts found, {facts.to_review} to review.
          </span>
        </FileRow>
        {reading.data?.parse_error_code === "partial_extraction" && reading.data.message && <p>{reading.data.message}</p>}
        <div className={styles.nums}>
          <div className={styles.num}>
            <span>Facts found</span>
            <b>{found}</b>
          </div>
          <div className={styles.num}>
            <span>To review</span>
            <b>{facts.to_review}</b>
          </div>
        </div>
        {found > 0 && (
          <>
            <span
              className={styles.factMeter}
              role="img"
              aria-label={
                toReview === found ? `${found} facts found, all ${found} to review` : `${found} facts found, ${toReview} to review, ${found - toReview} already decided`
              }
            >
              {Array.from({ length: found }, (_, index) => (
                <i key={index} data-state={index < found - toReview ? "ok" : undefined} />
              ))}
            </span>
            <p className={styles.legend}>
              <i className={styles.key} aria-hidden="true" />
              one per fact, each waiting for you to check it
              {toReview < found && (
                <>
                  <i className={styles.key} data-state="ok" aria-hidden="true" />
                  already decided
                </>
              )}
            </p>
          </>
        )}
        {reading.data && <HiddenTextPanel chars={reading.data.hidden_text_chars} flags={reading.data.hidden_text_flags} />}
      </section>
      <div className={styles.navrow}>
        {back}
        <Button variant="primary" onPress={() => documentId && onDone(documentId)}>
          Review the facts
          <ArrowRightGlyph size={14} />
        </Button>
      </div>
    </>
  );
}

/** The file being read: a document mark, its name, one line on how it is going, and a status tag (design .file). */
function FileRow({ name, tag, children }: { name: string; tag: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.file}>
      <span className={styles.fileMark}>
        <DocumentGlyph size={20} />
      </span>
      <div className={styles.fileText}>
        <b>{name}</b>
        <small>{children}</small>
      </div>
      {tag}
    </div>
  );
}
