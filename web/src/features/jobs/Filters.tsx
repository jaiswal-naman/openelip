"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShareBar } from "@/components/charts/ShareBar";
import { type ChartTone, toneColor } from "@/components/charts/tones";
import { ChevronDownIcon } from "@/components/icons/icons";
import { Count } from "@/components/ui/Viewer";
import { COUNTRIES } from "./countries";
import { typedQuery } from "./SearchForm";
import { type Ats, type CompanyCount, parseSearch, type SearchParams, searchHref, type SourceCount, sourceLabel } from "./jobs";
import styles from "./jobs.module.css";

/** Each board's colour, the same in the split bar and in the list under it. Dark mode turns the tones silver. */
export const SOURCE_TONES: Record<Ats, ChartTone> = { ashby: "accent", greenhouse: "green", lever: "violet", direct: "grey" };

const REMOTE: { value: boolean | null; label: string }[] = [
  { value: null, label: "Any" },
  { value: true, label: "Remote only" },
  { value: false, label: "Not remote" },
];

/**
 * The filter column (design 06 .filters): country, remote and source are in the address, so each is a link or a change of
 * address; "Companies in these N" narrows the rows already loaded and stays on the page.
 */
export function Filters({
  params,
  sources,
  companies,
  loaded,
  company,
  onCompany,
}: {
  params: SearchParams;
  /** `meta.sources`; `null` while the first page loads or when the API did not give it. */
  sources: SourceCount[] | null;
  companies: CompanyCount[];
  /** How many rows are loaded: the N of "Companies in these N". */
  loaded: number;
  company: string | null;
  onCompany: (name: string | null) => void;
}) {
  const router = useRouter();
  const total = sources?.reduce((sum, row) => sum + row.count, 0) ?? null;
  const widest = companies[0]?.count ?? 0;

  return (
    <section className={`${styles.filters} rise`} style={{ ["--rise-delay" as string]: "60ms" }} aria-label="Filters">
      <div className={styles.fgrp}>
        <label className={styles.fl} htmlFor="job-country">
          Country
        </label>
        <span className={styles.selw}>
          <select
            id="job-country"
            className={styles.sel}
            value={params.country ?? ""}
            aria-describedby="job-country-note"
            onChange={(event) =>
              router.push(searchHref(params, { country: parseSearch({ country: event.target.value }).country, q: typedQuery() ?? params.q }))
            }
          >
            <option value="">Any country</option>
            {COUNTRIES.map((country) => (
              <option key={country.code} value={country.code}>
                {country.name}
              </option>
            ))}
          </select>
          <ChevronDownIcon />
        </span>
        <p id="job-country-note" className={styles.hint}>
          A country filter matches only jobs whose country could be read from the posting; the rest are left out.
        </p>
      </div>

      <div className={styles.fgrp}>
        <span className={styles.fl} id="job-remote">
          Remote
        </span>
        <nav className={styles.fseg} aria-labelledby="job-remote">
          {REMOTE.map((option) => (
            <Link
              key={option.label}
              href={searchHref(params, { remote: option.value })}
              aria-current={params.remote === option.value ? "true" : undefined}
              scroll={false}
            >
              {option.label}
            </Link>
          ))}
        </nav>
      </div>

      <div className={styles.fgrp}>
        <span className={styles.fl} id="job-source">
          Source
        </span>
        {sources === null ? (
          <p className={styles.hint}>Counts by board are not available right now.</p>
        ) : (
          <>
            <ShareBar
              label="Open jobs by board"
              parts={sources.map((row) => ({ label: `from ${sourceLabel(row.ats)}`, value: row.count, tone: SOURCE_TONES[row.ats] }))}
            />
            <nav className={styles.srcl} aria-labelledby="job-source">
              <SourceLink href={searchHref(params, { source: null })} current={params.source === null} label="All sources" count={total ?? 0} />
              {sources.map((row) => (
                <SourceLink
                  key={row.ats}
                  href={searchHref(params, { source: row.ats })}
                  current={params.source === row.ats}
                  label={sourceLabel(row.ats)}
                  count={row.count}
                  tone={SOURCE_TONES[row.ats]}
                />
              ))}
            </nav>
            <p className={styles.hint}>Open jobs per board for this country and remote choice, before the search words.</p>
          </>
        )}
      </div>

      {companies.length > 0 && (
        <div className={styles.fgrp}>
          <span className={styles.fl}>
            <span id="job-companies">Companies in these {loaded}</span>
            {company !== null && (
              <button type="button" className={styles.clear} onClick={() => onCompany(null)}>
                Clear
              </button>
            )}
          </span>
          <div className={styles.cbars} role="group" aria-labelledby="job-companies">
            {companies.map((row) => (
              <button
                key={row.name}
                type="button"
                className={styles.cb}
                aria-pressed={company === row.name}
                onClick={() => onCompany(company === row.name ? null : row.name)}
              >
                <span className={styles.cbName}>{row.name}</span>
                <span className={styles.track} aria-hidden="true">
                  <i style={{ width: `${Math.round((row.count / widest) * 100)}%` }} />
                </span>
                <b>{row.count}</b>
                {/* The name is the visible words plus this, so what a person sees is what a voice user says (WCAG 2.5.3) */}
                <span className="sr-only"> of {loaded} results</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function SourceLink({ href, current, label, count, tone }: { href: string; current: boolean; label: string; count: number; tone?: ChartTone }) {
  return (
    <Link
      href={href}
      className={styles.sr2}
      aria-current={current ? "true" : undefined}
      scroll={false}
    >
      <i aria-hidden="true" style={tone === undefined ? undefined : { background: toneColor(tone) }} />
      <span>{label}</span>
      <b>
        <Count value={count} />
      </b>
      <span className="sr-only"> open jobs</span>
    </Link>
  );
}
