"use client";

import { type ReactNode, useState } from "react";
import { CompanyBadge } from "@/components/ui/CompanyBadge";
import { CrewMark } from "@/components/ui/CrewPlate";
import { Panel } from "@/components/ui/Panel";
import { LocalTime } from "@/components/ui/Viewer";
import { safeHttpUrl } from "@/features/jobs/jobs";
import type { CampaignDetail, DossierClaim } from "../queries";
import styles from "./dossier.module.css";

const TOPIC_LABELS: Record<string, string> = {
  product: "Product",
  customers: "Customers",
  size: "Size",
  funding: "Funding",
  engineering: "Engineering",
  hiring_process: "Hiring process",
  values: "Values",
  leadership: "Leadership",
  news: "News",
  culture: "Culture",
  other: "Other",
};

/** How many claim cards show before "Show more", so the tab fits one screen. */
export const DOSSIER_PAGE = 12;
// The most cells a topic's small bar draws; a topic with more claims shows its exact count beside a full bar.
const BAR_CELLS = 4;

const topicLabel = (topic: string) => TOPIC_LABELS[topic] ?? topic;
const topicOf = (claim: DossierClaim) => claim.topic ?? "other";

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return "unknown source";
  }
}

function LinkGlyph() {
  return (
    <svg className={styles.glyph} viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </svg>
  );
}

/** One claim as a card: its number (a link to the first source when the address is safe), topic, text, then each quote on demand. */
function ClaimCard({ claim, n }: { claim: DossierClaim; n: number }) {
  const first = claim.sources[0];
  const href = first === undefined ? null : safeHttpUrl(first.url);
  return (
    <li className={styles.card}>
      <span className={styles.cardHead}>
        {href !== null ? (
          <a className={styles.cite} href={href} target="_blank" rel="noopener noreferrer nofollow" aria-label={`Source ${n}: open the source page (opens in a new tab)`}>
            {n}
          </a>
        ) : (
          <span className={styles.cite}>
            <span className="sr-only">Source </span>
            {n}
          </span>
        )}
        {topicLabel(topicOf(claim))}
      </span>
      <p className={styles.text}>{claim.text}</p>
      {claim.injection_suspected && <p className={styles.flag}>This page carried an instruction meant for an AI, so it was not used.</p>}
      {first !== undefined && (
        <div className={styles.cardFoot}>
          <span className={styles.host}>
            <LinkGlyph />
            <span>{hostOf(first.url)}</span>
          </span>
          <details className={styles.quote}>
            <summary>{claim.sources.length > 1 ? `${claim.sources.length} quotes` : "Quote"}</summary>
            {claim.sources.map((source, index) => (
              <blockquote key={`${source.url}:${index}`} className={styles.qt}>
                <p>&ldquo;{source.quote}&rdquo;</p>
                <small>
                  <LinkGlyph />
                  <span>
                    <span className={styles.mono}>{hostOf(source.url)}</span> · fetched <LocalTime iso={source.retrieved_at} />
                  </span>
                </small>
              </blockquote>
            ))}
          </details>
        </div>
      )}
    </li>
  );
}

/** The site the most claims were quoted from, and when its newest quote was fetched. */
function mainSource(claims: DossierClaim[]): { host: string; fetched: string } | null {
  const counts = new Map<string, { count: number; fetched: string }>();
  for (const source of claims.flatMap((claim) => claim.sources)) {
    const host = hostOf(source.url);
    const seen = counts.get(host);
    if (seen === undefined) counts.set(host, { count: 1, fetched: source.retrieved_at });
    else counts.set(host, { count: seen.count + 1, fetched: source.retrieved_at > seen.fetched ? source.retrieved_at : seen.fetched });
  }
  let best: { host: string; fetched: string; count: number } | null = null;
  for (const [host, value] of counts) if (best === null || value.count > best.count) best = { host, ...value };
  return best === null ? null : { host: best.host, fetched: best.fetched };
}

/**
 * The company dossier (CMP-02, design 11-campaign-dossier): topic filters with their claim counts and the topics not found,
 * the claims as numbered cards (each quote word for word from the company's own pages, with when it was fetched), and a
 * footer naming the source, the Researcher and how many claims were cited. Text only: nothing from a page is rendered as HTML.
 * `company` puts the company's badge beside the source.
 */
export function DossierTab({ dossier, company, logoUrl }: { dossier: CampaignDetail["dossier"]; company?: string; logoUrl?: string }) {
  const [topic, setTopic] = useState<string>("all");
  const [shown, setShown] = useState(DOSSIER_PAGE);
  const panel = (children: ReactNode) => (
    <Panel title="Company dossier" sub="What the dossier covers: cited claims per topic, each quoted word for word" action={{ href: "?tab=crew", label: "Who built it" }}>
      {children}
    </Panel>
  );
  if (dossier === null) return panel(<p className={styles.empty}>The Researcher has not finished the dossier yet.</p>);

  const claims = dossier.claims as unknown as DossierClaim[];
  const numbered = claims.map((claim, index) => ({ claim, n: index + 1 }));
  const topics = [...new Set(claims.map(topicOf))];
  const countOf = (name: string) => claims.filter((claim) => topicOf(claim) === name).length;
  const picked = topic === "all" ? numbered : numbered.filter((item) => topicOf(item.claim) === topic);
  const visible = picked.slice(0, shown);
  const source = mainSource(claims);
  const missing = dossier.missing_topics.map(topicLabel);

  return panel(
    <>
      {dossier.incomplete && <p className={styles.notice}>This dossier is incomplete: some pages could not be read.</p>}
      {(topics.length > 0 || missing.length > 0) && (
        <div className={styles.topics}>
          {topics.length > 0 && (
            <div className={styles.topicList} role="group" aria-label={`Filter claims by topic. Cited claims per topic: ${topics.map((name) => `${topicLabel(name)} ${countOf(name)}`).join(", ")}`}>
              {["all", ...topics].map((name) => {
                const count = name === "all" ? claims.length : countOf(name);
                return (
                  <button
                    key={name}
                    type="button"
                    className={styles.topic}
                    data-all={name === "all" || undefined}
                    aria-pressed={topic === name}
                    onClick={() => {
                      setTopic(name);
                      setShown(DOSSIER_PAGE);
                    }}
                  >
                    <span className={styles.topicName}>
                      {name === "all" ? "All" : topicLabel(name)}
                      <span className={styles.count}>{count}</span>
                      {/* named by what it shows plus the word, never other words (WCAG 2.5.3) */}
                      <span className="sr-only">{count === 1 ? " claim" : " claims"}</span>
                    </span>
                    <span className={styles.bar} aria-hidden="true">
                      {Array.from({ length: BAR_CELLS }, (_, index) => (
                        <i key={index} data-on={index < count || undefined} />
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {missing.length > 0 && (
            <div className={styles.missing} role="note">
              <span className="sr-only">Not found on the company&apos;s pages: {missing.join(", ")}.</span>
              <span className={styles.missingLabel} aria-hidden="true">
                Not found on the company&apos;s pages:
              </span>
              {missing.map((name) => (
                <span key={name} className={styles.missingTag} aria-hidden="true">
                  {name}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
      {claims.length === 0 ? (
        <p className={styles.empty}>No claim could be checked against the company&apos;s own pages.</p>
      ) : (
        <>
          <ul className={styles.cards} aria-label="Dossier claims">
            {visible.map((item) => (
              <ClaimCard key={`${item.n}:${item.claim.text}`} claim={item.claim} n={item.n} />
            ))}
          </ul>
          {picked.length > visible.length && (
            <button type="button" className={styles.more} onClick={() => setShown((count) => count + DOSSIER_PAGE)}>
              Show {Math.min(DOSSIER_PAGE, picked.length - visible.length)} more of {picked.length - visible.length}
            </button>
          )}
        </>
      )}
      <div className={styles.foot}>
        {source !== null && (
          <div className={styles.footItem}>
            {company !== undefined ? <CompanyBadge name={company} logoUrl={logoUrl} /> : <span className={styles.footIcon}><LinkGlyph /></span>}
            <span>
              <span className={`${styles.strong} ${styles.mono}`}>{source.host}</span>
              <small>
                Fetched <LocalTime iso={source.fetched} />
              </small>
            </span>
          </div>
        )}
        <div className={styles.footItem}>
          <span className={styles.round}>
            <CrewMark role="researcher" />
          </span>
          <span>
            <span className={styles.strong}>Researcher</span>
            <small>Reads the company&apos;s own pages</small>
          </span>
        </div>
        <div className={styles.footItem}>
          <span className={styles.big}>{claims.length}</span>
          <span>
            <span className={styles.strong}>Cited claims</span>
            <small>Only quotes found on the company&apos;s own pages</small>
          </span>
        </div>
      </div>
    </>,
  );
}
