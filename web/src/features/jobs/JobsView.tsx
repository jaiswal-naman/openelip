"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { LinkButton } from "@/components/ui/LinkButton";
import { EmptyState, ErrorState, ProgressLine } from "@/components/ui/States";
import { Count } from "@/components/ui/Viewer";
import { useApi } from "@/lib/api/context";
import { Filters } from "./Filters";
import { companyCounts, companyName, hasFilters, type SearchParams, VIEW_PAGE_SIZE } from "./jobs";
import styles from "./jobs.module.css";
import { JobList, JobsSkeleton, Pages } from "./JobList";
import { LoadMore } from "./LoadMore";
import { jobsQuery, openCountQuery } from "./queries";
import { SearchForm } from "./SearchForm";

/**
 * Open jobs (design 06-jobs-search): the header with the index size, the search bar, the filter column and the results grid.
 * The page remounts this with a new `key` whenever the URL's search changes, so a new search starts again at its first page.
 * The grid shows ten cards a page over the rows loaded so far; "Load more" adds the next twenty by the API's cursor, which
 * stays out of the URL. Choosing a company narrows the loaded rows, which is why its list says "in these N".
 */
export function JobsView({ params }: { params: SearchParams }) {
  const api = useApi();
  const jobs = useInfiniteQuery(jobsQuery(api, params));
  const openCount = useQuery(openCountQuery(api));
  const [company, setCompany] = useState<string | null>(null);
  const [page, setPage] = useState(0);

  const rows = jobs.data?.pages.flatMap((one) => one.rows) ?? [];
  const keywordOnly = jobs.data?.pages[0]?.mode === "keyword";
  const sources = jobs.data?.pages[0]?.sources ?? null;
  const filtered = hasFilters(params);
  const nextPageFailed = jobs.isFetchNextPageError;

  const shown = company === null ? rows : rows.filter((row) => companyName(row.company_name) === company);
  const pageCount = Math.max(1, Math.ceil(shown.length / VIEW_PAGE_SIZE));
  const current = Math.min(page, pageCount - 1);
  const onPage = shown.slice(current * VIEW_PAGE_SIZE, (current + 1) * VIEW_PAGE_SIZE);
  const from = shown.length === 0 ? 0 : current * VIEW_PAGE_SIZE + 1;
  const to = current * VIEW_PAGE_SIZE + onPage.length;
  const showing =
    company === null
      ? `Showing ${from}–${to} of ${rows.length} ${rows.length === 1 ? "job" : "jobs"}`
      : `Showing ${from}–${to} of ${shown.length} ${shown.length === 1 ? "job" : "jobs"} (filtered from ${rows.length})`;

  function pickCompany(name: string | null) {
    setCompany(name);
    setPage(0);
  }

  function loadMore() {
    const before = rows.length;
    void jobs.fetchNextPage().then((result) => {
      // Show the first of the new rows. With a company chosen the new rows may hold none of it, so stay where the person is.
      if (company === null && !result.isError) setPage(Math.floor(before / VIEW_PAGE_SIZE));
    });
  }

  const indexSize = openCount.isError ? null : openCount.data;

  return (
    <div className={styles.page}>
      <header className={styles.hdr}>
        <div className={styles.ttl}>
          <p className="t-eyebrow muted">Jobs · Public company boards</p>
          <h1 className="t-page">Open jobs</h1>
          <p className={styles.lead}>Search open jobs from public company boards by meaning and by keyword. No account needed.</p>
        </div>
        <dl className={styles.idx} aria-label="The index: open jobs read from company boards">
          <div>
            <dt>{indexSize === null ? "index size not available" : "open jobs in the index"}</dt>
            <dd>{indexSize === undefined ? "–" : indexSize === null ? "?" : <Count value={indexSize} />}</dd>
          </div>
          <div>
            <dt>shown for this search</dt>
            <dd>{jobs.data === undefined ? "–" : rows.length}</dd>
          </div>
        </dl>
      </header>

      <SearchForm params={params} />

      <div className={styles.layout}>
        <Filters
          params={params}
          sources={sources}
          companies={companyCounts(rows)}
          loaded={rows.length}
          company={company}
          onCompany={pickCompany}
        />

        <section className={`${styles.results} rise`} style={{ ["--rise-delay" as string]: "120ms" }} aria-label="Results" aria-busy={jobs.isFetching}>
          <div className={styles.listhead}>
            <b>{jobs.data === undefined ? "" : rows.length === 0 ? "No jobs" : showing}</b>
            <span>
              {openCount.isError ? (
                "Index size not available"
              ) : openCount.data === undefined ? (
                ""
              ) : (
                <>
                  <Count value={openCount.data} /> open jobs in the index
                </>
              )}
            </span>
          </div>
          {keywordOnly && <p className={styles.note}>Keyword results only right now.</p>}
          <div className={styles.progress}>
            <ProgressLine active={jobs.isFetching} />
          </div>
          <p role="status" className="sr-only">
            {jobs.isFetching ? "Loading jobs" : jobs.data === undefined ? "" : `${rows.length} jobs loaded, ${onPage.length} shown`}
          </p>

          {jobs.isError && !nextPageFailed && (
            <ErrorState what="Could not load jobs." error={jobs.error} onRetry={() => void jobs.refetch()} />
          )}

          {jobs.data === undefined && jobs.isPending && <JobsSkeleton />}

          {jobs.data !== undefined && rows.length === 0 && !jobs.isError && (
            <EmptyState
              action={
                filtered ? (
                  <LinkButton href="/jobs" size="sm">
                    Clear the search
                  </LinkButton>
                ) : undefined
              }
            >
              {filtered
                ? "No open jobs match this search. Try fewer words, or clear the filters."
                : "The job index has no open jobs yet. The person who runs this server can fill it with python -m app.cli ingest run."}
            </EmptyState>
          )}

          {onPage.length > 0 && <JobList jobs={onPage} />}

          {rows.length > 0 && (
            <div className={styles.pager}>
              <Pages count={pageCount} current={current} onPick={setPage} />
              {jobs.hasNextPage && (
                <LoadMore isPending={jobs.isFetchingNextPage} error={nextPageFailed ? jobs.error : null} onLoad={loadMore} />
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
