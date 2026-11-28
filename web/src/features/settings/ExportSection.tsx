"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { buttonClass } from "@/components/ui/buttonStyles";
import { ErrorState } from "@/components/ui/States";
import { Tag } from "@/components/ui/Tag";
import { LocalTime } from "@/components/ui/Viewer";
import { requestExport, requestQuery } from "@/features/privacy/api";
import { useApi } from "@/lib/api/context";
import { describeFailure } from "@/lib/api/problems";
import { CardHead } from "./CardHead";
import styles from "./settings.module.css";

const POLL_MS = 5000; // the API asks for 5 seconds between polls (Retry-After on an unfinished request)
const HOLDS = ["Account", "Record", "Documents", "Consents", "Log of what was done"];

const DownloadGlyph = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon15}>
    <path d="M12 4v11M7 10l5 5 5-5M5 19.5h14" />
  </svg>
);

/**
 * 05 Export your data (TRU-01): ask for the archive, watch it being made, then a link to download it. The worker builds it and
 * keeps it for 7 days. The request id lives in the page (SettingsView), so moving between cards does not lose it; nothing is
 * stored in the browser. The download is the API's own owner-only route.
 */
export function ExportSection({ requestId, onRequested, pollMs = POLL_MS }: { requestId: string | null; onRequested: (id: string) => void; pollMs?: number }) {
  const api = useApi();
  const start = useMutation({ mutationFn: () => requestExport(api), onSuccess: (request) => onRequested(request.id) });
  const request = useQuery({
    ...requestQuery(api, requestId ?? ""),
    enabled: requestId !== null,
    refetchInterval: (query) => (query.state.status === "error" || ["succeeded", "failed"].includes(query.state.data?.status ?? "") ? false : pollMs),
  });

  const status = request.data?.status;
  const download = request.data?.download ?? null;
  const working = requestId !== null && status !== "succeeded" && status !== "failed" && !request.isError;

  return (
    <>
      <CardHead id="export" />
      <p className={styles.tx}>
        Download everything this server holds about you as one ZIP file: your account, record, documents, consents and the log of what
        was done with them. The file is kept for 7 days.
      </p>
      <div className={styles.zip}>
        <span className={styles.tic} aria-hidden="true">
          <svg viewBox="0 0 24 24" className={styles.icon15}>
            <path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V4.5a1 1 0 0 1 1-1z" />
            <path d="M14 3.5V8h4M11 7h1M11 10h1M11 13h1" />
          </svg>
        </span>
        <ul aria-label="What the ZIP file holds" className={styles.zipList}>
          {HOLDS.map((item) => (
            <li key={item}>
              <Tag>{item}</Tag>
            </li>
          ))}
        </ul>
      </div>

      {request.isError ? (
        <ErrorState what="Could not check your export." error={request.error} onRetry={() => void request.refetch()} />
      ) : working ? (
        <div className={styles.row}>
          <span role="status">
            <Tag tone="accent">Export requested</Tag>
          </span>
          <span className={styles.hint}>{status === "running" ? "Preparing your export. This can take a minute." : "Your export is queued."}</span>
        </div>
      ) : status === "succeeded" && download ? (
        <div className={styles.row}>
          <a className={buttonClass("primary")} href={download.path} download>
            <DownloadGlyph />
            Download your data (ZIP)
          </a>
          <span className={styles.hint}>
            Available until <LocalTime iso={download.available_until} />. After that it is deleted and you can ask for a new one.
          </span>
        </div>
      ) : (
        <>
          {status === "succeeded" && (
            <p role="status" className={styles.tx}>
              This export has expired. Ask for a new one.
            </p>
          )}
          {status === "failed" && (
            <p role="alert" className={styles.err}>
              The export failed. Nothing was lost. Try again.
            </p>
          )}
          {start.isError && (
            <p role="alert" className={styles.err}>
              {describeFailure(start.error)}
            </p>
          )}
          <div className={styles.row}>
            <Button isPending={start.isPending} onPress={() => start.mutate()}>
              <DownloadGlyph />
              {status === undefined ? "Export all data" : "Export again"}
            </Button>
          </div>
        </>
      )}
    </>
  );
}
