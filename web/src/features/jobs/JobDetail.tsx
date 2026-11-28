"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type KeyboardEvent, type ReactNode, useMemo, useRef, useState } from "react";
import { MeterLegend } from "@/components/charts/Legend";
import { SegmentMeter } from "@/components/charts/SegmentMeter";
import { CheckGlyph } from "@/components/icons/design";
import { ExternalLinkIcon } from "@/components/icons/icons";
import { buttonClass } from "@/components/ui/buttonStyles";
import { CompanyBadge } from "@/components/ui/CompanyBadge";
import { Panel } from "@/components/ui/Panel";
import { Tag } from "@/components/ui/Tag";
import { LocalTime } from "@/components/ui/Viewer";
import { EMPLOYMENT_TYPE_LABELS, NOT_STATED } from "@/lib/labels";
import { useViewer } from "@/lib/viewer";
import { citationResolves } from "@/ui/patterns/HighlightedText";
import styles from "./detail.module.css";
import { arrangementsText, companyName, dayText, locationText, payText, safeHttpUrl, sourceLabel, unplacedWords } from "./jobs";
import { RequirementList, requirementNumbers } from "./RequirementList";
import { SectionText } from "./SectionText";
import { sectionOf, splitSections } from "./sections";
import type { JobDetail as JobDetailData } from "./types";

const ORDINAL = /^\d{1,5}$/; // an ordinal is a smallint: anything else in ?req= is not one
const TABS = [
  { id: "req", label: "Requirements" },
  { id: "desc", label: "Description" },
  { id: "facts", label: "Facts" },
] as const;
type TabId = (typeof TABS)[number]["id"];

/**
 * One job (design 07-job-detail): its header, then three tabs. Requirements shows how many the posting states and each as
 * a card; pressing one opens the Description tab at the section that holds its exact words, marked (IDX-05, IDX-06,
 * IDX-08). Description is the posting split by its own headings, one section at a time with a previous/next pager. Facts
 * is what the posting states and where it came from. The tab is `?tab=` and the marked requirement `?req=<ordinal>` in
 * the address, so a reload or a shared link lands on the same view. All posting text is shown as text, never as markup.
 */
export function JobDetail({ job }: { job: JobDetailData }) {
  const viewer = useViewer();
  const search = useSearchParams();
  const points = useMemo(() => Array.from(job.description), [job.description]);
  const sections = useMemo(() => splitSections(job.description), [job.description]);
  // A requirement is shown as highlightable only while its words are found at its span in this text.
  const resolved = useMemo(
    () => new Set(job.requirements.filter((r) => citationResolves(points, r.span, r.text)).map((r) => r.ordinal)),
    [job.requirements, points],
  );

  const [selected, setSelected] = useState<number | null>(() => {
    const asked = search.get("req");
    return asked !== null && ORDINAL.test(asked) ? Number(asked) : null;
  });
  // What is marked is only ever a requirement that exists and whose citation resolves. An ordinal in the address that
  // matches none, or one that is withheld, marks nothing (threat T-02-37).
  const active = selected !== null && resolved.has(selected) ? job.requirements.find((r) => r.ordinal === selected) : undefined;

  const [tab, setTab] = useState<TabId>(() => {
    const asked = search.get("tab");
    if (asked === "desc" || asked === "facts" || asked === "req") return asked;
    return active !== undefined ? "desc" : "req";
  });
  const [section, setSection] = useState(() => (active === undefined ? 0 : Math.max(0, sectionOf(sections, active.span))));
  const descRef = useRef<HTMLElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const extracted = job.requirements_version === job.content_version;
  const closed = job.status === "closed";
  const applyUrl = safeHttpUrl(job.apply_url);
  const words = unplacedWords(job);
  const numbers = requirementNumbers(job.requirements);
  const required = job.requirements.filter((requirement) => requirement.importance === "required").length;
  const preferred = job.requirements.length - required;
  const company = companyName(job.company_name);
  const pay = job.pay === null ? null : payText(job.pay, viewer.locale);

  /** The address is state a person may reload or share (FRONTEND_UI 9.4): written with the history API, no request, no scroll. */
  function writeAddress(nextTab: TabId, ordinal: number | null) {
    const url = new URL(window.location.href);
    if (ordinal === null) url.searchParams.delete("req");
    else url.searchParams.set("req", String(ordinal));
    if (nextTab === "req" || (nextTab === "desc" && ordinal !== null)) url.searchParams.delete("tab");
    else url.searchParams.set("tab", nextTab);
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }

  function openTab(next: TabId) {
    setTab(next);
    writeAddress(next, next === "desc" ? selected : null);
    if (next !== "desc") setSelected(null);
  }

  function select(ordinal: number | null) {
    setSelected(ordinal);
    const requirement = job.requirements.find((r) => r.ordinal === ordinal);
    if (requirement === undefined) {
      writeAddress(tab, null);
      return;
    }
    const at = sectionOf(sections, requirement.span);
    if (at >= 0) setSection(at);
    setTab("desc");
    writeAddress("desc", ordinal);
    // The person pressed a card that is now hidden: the words they asked for get the focus, and are announced.
    requestAnimationFrame(() => descRef.current?.focus({ preventScroll: true }));
  }

  function openSection(index: number) {
    setSection(index);
    if (active !== undefined && sectionOf(sections, active.span) !== index) {
      setSelected(null);
      writeAddress("desc", null);
    }
  }

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    const to = event.key === "Home" ? 0 : event.key === "End" ? TABS.length - 1 : (index + step + TABS.length) % TABS.length;
    if (step === 0 && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    openTab(TABS[to].id);
    tabRefs.current[to]?.focus();
  }

  const facts: { label: string; icon: ReactNode; value: ReactNode; muted?: boolean }[] = [
    { label: "Workplace", icon: <HomeGlyph />, value: arrangementsText(job.work_arrangements), muted: job.work_arrangements.length === 0 },
    {
      label: "Location",
      icon: <PinGlyph />,
      value: words === null ? locationText(job) : `${locationText(job)} · Posting says: ${words}`,
      muted: job.country === null && job.city === null,
    },
    {
      label: "Employment type",
      icon: <BagGlyph />,
      value: EMPLOYMENT_TYPE_LABELS[job.employment_type] ?? job.employment_type,
      muted: job.employment_type === "unknown",
    },
    { label: "Pay", icon: <CashGlyph />, value: pay ?? NOT_STATED, muted: pay === null || pay === NOT_STATED },
    { label: "Source", icon: <ListGlyph />, value: sourceLabel(job.source.ats) },
    { label: "Verified open", icon: <CheckGlyph size={13} />, value: <LocalTime iso={job.last_verified_at} /> },
  ];
  if (job.posted_at !== null) facts.push({ label: "Posted", icon: <CalGlyph />, value: <LocalTime iso={job.posted_at} /> });
  if (closed) facts.push({ label: "Closed", icon: <CalGlyph />, value: job.closed_at === null ? "Closed" : <LocalTime iso={job.closed_at} /> });

  const counts: Record<TabId, number> = { req: job.requirements.length, desc: sections.length, facts: facts.length };
  const current = sections[Math.min(section, sections.length - 1)];
  const verified = dayText(job.last_verified_at, viewer);

  return (
    <article className={styles.page}>
      <nav className={styles.crumb} aria-label="Breadcrumb">
        <Link href="/jobs">Open jobs</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{company}</span>
      </nav>
      <p className={`t-eyebrow muted ${styles.eyebrow}`} suppressHydrationWarning>
        {closed ? "Closed job · Kept for reference" : `Open job · Verified open ${verified}`}
      </p>
      <h1 className={`t-page ${styles.title}`}>{job.title}</h1>
      <div className={styles.who}>
        <CompanyBadge name={company} />
        <b>{company}</b>
        <span>{locationText(job)}</span>
        <div className={styles.acts}>
          {!closed &&
            (applyUrl === null ? (
              <span className={styles.nolink}>No link in the posting</span>
            ) : (
              <a
                href={applyUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className={buttonClass("primary", "sm")}
                aria-label={`View posting for ${job.title} (opens in a new tab)`}
              >
                View posting
                <ExternalLinkIcon />
              </a>
            ))}
          <Link href="/jobs" className={buttonClass("quiet", "sm")}>
            <BackGlyph />
            Back to open jobs
          </Link>
        </div>
      </div>

      {closed && (
        <p className={styles.closed}>
          <span className={styles.closedLabel}>Closed</span>
          <span>
            {job.closed_at === null ? (
              "This job has closed. It is kept here for reference."
            ) : (
              <>
                This job closed on <LocalTime iso={job.closed_at} />. It is kept here for reference.
              </>
            )}
          </span>
        </p>
      )}

      <div className={styles.tabs} role="tablist" aria-label="Job sections">
        {TABS.map((item, index) => (
          <button
            key={item.id}
            ref={(node) => {
              tabRefs.current[index] = node;
            }}
            id={`job-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            aria-controls={`job-panel-${item.id}`}
            tabIndex={tab === item.id ? 0 : -1}
            onClick={() => openTab(item.id)}
            onKeyDown={(event) => onTabKey(event, index)}
          >
            {item.label}
            <em>{counts[item.id]}</em>
          </button>
        ))}
      </div>

      {tab === "req" && (
        <div id="job-panel-req" role="tabpanel" aria-labelledby="job-tab-req" className={styles.reqwrap}>
          <Panel title="Requirements read from the posting" sub={extracted && job.requirements.length > 0 ? "One segment per required item" : undefined} delay={60}>
            {extracted && job.requirements.length > 0 ? (
              <>
                <div className={styles.cnt}>
                  <div>
                    <b>{required}</b>
                    <span>required</span>
                  </div>
                  <div>
                    <b className={preferred === 0 ? styles.zero : undefined}>{preferred}</b>
                    <span>preferred</span>
                  </div>
                </div>
                <SegmentMeter
                  met={required}
                  total={job.requirements.length}
                  label={`${required} required ${required === 1 ? "item" : "items"}, ${preferred} preferred`}
                  className={styles.rmeter}
                />
                <MeterLegend on="required" off="preferred" />
              </>
            ) : (
              <p className={styles.quiet}>
                {extracted ? "No requirements were found in this posting." : "Requirements have not been extracted for this version yet."}
              </p>
            )}
            <dl className={styles.minifacts}>
              <div>
                <dt>Workplace</dt>
                <dd className={job.work_arrangements.length === 0 ? styles.quiet : undefined}>{arrangementsText(job.work_arrangements)}</dd>
              </div>
              <div>
                <dt>Pay</dt>
                <dd className={pay === null || pay === NOT_STATED ? styles.quiet : undefined}>{pay === null || pay === NOT_STATED ? "Not stated" : pay}</dd>
              </div>
              <div>
                <dt>Source</dt>
                <dd>{sourceLabel(job.source.ats)}</dd>
              </div>
            </dl>
            <button type="button" className={`${buttonClass("secondary", "sm")} ${styles.start}`} onClick={() => openTab("facts")}>
              All posting facts
            </button>
          </Panel>

          <Panel
            title="Requirements"
            sub={
              !extracted
                ? "Not read from this version of the posting yet"
                : job.requirements.length === 0
                  ? "None found in the posting"
                  : [required > 0 ? `Required (${required})` : null, preferred > 0 ? `Preferred (${preferred})` : null].filter(Boolean).join(" · ")
            }
            aside={required > 0 && extracted ? <Tag tone="accent">{required} required</Tag> : undefined}
            delay={120}
          >
            {!extracted ? (
              <p className={styles.quiet}>Requirements have not been extracted for this version yet.</p>
            ) : job.requirements.length === 0 ? (
              <p className={styles.quiet}>No requirements were found in this posting.</p>
            ) : (
              <RequirementList
                requirements={job.requirements}
                resolved={resolved}
                selected={selected}
                onSelect={select}
                moreNote={(hidden) => {
                  const where = new Set(hidden.map((requirement) => sectionOf(sections, requirement.span)));
                  const only = where.size === 1 ? sections[[...where][0]] : undefined;
                  return only !== undefined && sections.length > 1 ? `listed under ${only.title} in the job description` : null;
                }}
              />
            )}
          </Panel>
        </div>
      )}

      {tab === "desc" && (
        <div id="job-panel-desc" role="tabpanel" aria-labelledby="job-tab-desc" className={sections.length > 1 ? styles.descwrap : undefined}>
          {sections.length > 1 && (
            <section className={`${styles.tocPanel} rise`} aria-labelledby="job-toc">
              <h2 id="job-toc" className={styles.tocTitle}>
                Job description<small>As read from the posting</small>
              </h2>
              <nav className={styles.toc} aria-labelledby="job-toc">
                {sections.map((item, index) => (
                  <button key={item.start} type="button" aria-current={index === section ? "true" : undefined} onClick={() => openSection(index)}>
                    {item.title}
                    {item.items > 0 && <em>{item.items}</em>}
                  </button>
                ))}
              </nav>
            </section>
          )}
          <section
            ref={descRef}
            tabIndex={-1}
            className={`${styles.descPanel} rise`}
            style={{ ["--rise-delay" as string]: "60ms" }}
            aria-label="Job description"
          >
            {active !== undefined && (
              <p className={styles.markbar}>
                <span>Requirement {String(numbers.get(active.ordinal) ?? 0).padStart(2, "0")} is marked below.</span>
                <button type="button" onClick={() => select(null)}>
                  Clear the mark
                </button>
                <button type="button" onClick={() => openTab("req")}>
                  Back to requirements
                </button>
              </p>
            )}
            {current === undefined ? (
              <p className={styles.quiet}>{NOT_STATED}</p>
            ) : (
              <div className={styles.descScroll}>
                <SectionText points={points} section={current} span={active?.span ?? null} callout={active === undefined ? undefined : numbers.get(active.ordinal)} />
              </div>
            )}
            {sections.length > 1 && (
              <div className={styles.secnav}>
                <button
                  type="button"
                  className={buttonClass("secondary", "sm")}
                  onClick={() => openSection((section + sections.length - 1) % sections.length)}
                  aria-label={`Previous section: ${sections[(section + sections.length - 1) % sections.length].title}`}
                >
                  <ChevronGlyph back />
                  {sections[(section + sections.length - 1) % sections.length].title}
                </button>
                <button
                  type="button"
                  className={buttonClass("secondary", "sm")}
                  onClick={() => openSection((section + 1) % sections.length)}
                  aria-label={`Next section: ${sections[(section + 1) % sections.length].title}`}
                >
                  {sections[(section + 1) % sections.length].title}
                  <ChevronGlyph />
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {tab === "facts" && (
        <div id="job-panel-facts" role="tabpanel" aria-labelledby="job-tab-facts">
          <Panel title="Posting facts" sub="What the posting states, and where it came from" delay={60}>
            <dl className={styles.factgrid}>
              {facts.map((fact) => (
                <div key={fact.label} className={styles.fc}>
                  <dt>
                    {fact.icon}
                    {fact.label}
                  </dt>
                  <dd className={fact.muted ? styles.quiet : undefined}>{fact.value}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        </div>
      )}
    </article>
  );
}

function Glyph({ children, size = 13 }: { children: ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

const HomeGlyph = () => (
  <Glyph>
    <path d="M4 11l8-6 8 6v8.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />
  </Glyph>
);
const PinGlyph = () => (
  <Glyph>
    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
    <circle cx="12" cy="10" r="2.3" />
  </Glyph>
);
const BagGlyph = () => (
  <Glyph>
    <rect x="3.5" y="7.5" width="17" height="12" rx="2" />
    <path d="M9 7.5v-2A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5v2" />
  </Glyph>
);
const CashGlyph = () => (
  <Glyph>
    <rect x="3.5" y="6.5" width="17" height="11" rx="2" />
    <circle cx="12" cy="12" r="2.5" />
  </Glyph>
);
const ListGlyph = () => (
  <Glyph>
    <path d="M4 6h16M4 12h16M4 18h10" />
  </Glyph>
);
const CalGlyph = () => (
  <Glyph>
    <rect x="4" y="5" width="16" height="15" rx="2.5" />
    <path d="M4 10h16M9 3v4M15 3v4" />
  </Glyph>
);
const BackGlyph = () => (
  <Glyph size={14}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </Glyph>
);
const ChevronGlyph = ({ back = false }: { back?: boolean }) => (
  <Glyph size={14}>
    <path d={back ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
  </Glyph>
);
