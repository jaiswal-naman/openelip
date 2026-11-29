"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { type KeyboardEvent, type ReactNode, useRef, useState } from "react";
import { ArrowRightGlyph } from "@/components/icons/design";
import { StatTile, StatTiles } from "@/components/ui/StatTile";
import { AiOffNotice, ErrorState } from "@/components/ui/States";
import { Tag, type TagTone } from "@/components/ui/Tag";
import { useApi } from "@/lib/api/context";
import type { Subprocessor } from "@/lib/api/types";
import { FlowDiagram } from "./FlowDiagram";
import { subprocessorsQuery } from "./queries";
import { flowLabel, kindLabel, pairTasks, type Sensitivity, serviceKey, splitReceives } from "./trust";
import styles from "./trust.module.css";

const SHOWN_TASKS = 4;
const TONE: Record<Sensitivity, TagTone> = { synthetic: "ok", identified: "bad", public: "neutral", "de-identified": "accent" };

/** The page head (design .eyebrow, h1, .lead); the lede runs wider than the shared title block allows, as in the design. */
function Head() {
  return (
    <header className={styles.head}>
      <p className="t-label t-eyebrow">Control</p>
      <h1 className="t-page">Trust</h1>
      <p className={styles.lead}>The model providers and other services this server sends data to, read from its running configuration.</p>
    </header>
  );
}

/**
 * Who receives data from this server (TRU-04, PLT-05; design 25-trust). The API builds the list from the running
 * configuration, so a model provider appears only when a task would really be sent to it. The diagram, the counts and the
 * tabs are all drawn from that one list.
 */
export function TrustView() {
  const api = useApi();
  const list = useQuery(subprocessorsQuery(api));

  if (list.isError) {
    return (
      <>
        <Head />
        <ErrorState what="Could not load the list of providers." error={list.error} onRetry={() => void list.refetch()} />
      </>
    );
  }
  if (list.data === undefined) {
    return (
      <>
        <Head />
        <div className={styles.skeleton} role="status" aria-label="Loading the list of providers" />
      </>
    );
  }

  const { items, outside_copies_statement } = list.data;
  const providers = items.filter((item) => item.kind === "model_provider");
  const emailHosts = items.filter((item) => item.kind === "email");

  return (
    <>
      <Head />
      <div className={styles.page}>
        {providers.length === 0 && (
          <AiOffNotice>
            No model provider is configured on this server, so nothing is sent to one. AI features are not set up. Search and everything
            already saved still work.
          </AiOffNotice>
        )}
        <div className={styles.trow}>
          <section className={`${styles.panel} rise`} aria-labelledby="flow-title">
            <h2 className={styles.panelTitle} id="flow-title">
              Where data goes<small>Every outside service in the running configuration</small>
            </h2>
            <FlowDiagram items={items} />
          </section>
          <div className={`${styles.side} rise`} style={{ ["--rise-delay" as string]: "60ms" }}>
            <StatTiles label="Services by kind">
              <StatTile label="Model providers" value={providers.length} small={names(providers)} />
              <StatTile label="Email hosts" value={emailHosts.length} small={names(emailHosts)} />
            </StatTiles>
            <div className={styles.note}>
              <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
                <circle cx="12" cy="12" r="8.5" />
                <path d="M12 11v5M12 8h.01" />
              </svg>
              <span>
                {outside_copies_statement}
                <br />
                <Link className={styles.lnk} href="/app/settings?section=delete">
                  Delete your account <ArrowRightGlyph />
                </Link>
              </span>
            </div>
          </div>
        </div>
        {items.length > 0 && <Services items={items} />}
        {items.length > 0 && <ServicesTable items={items} />}
      </div>
    </>
  );
}

const names = (items: Subprocessor[]) => (items.length === 0 ? "None" : items.map((item) => item.name).join(", "));

/** One tab per service (design .ptabs), with its purpose, what it is sent and the provider's terms. */
/**
 * Every service in one table for screen readers: the diagram draws them all and the tabs show one at a time, so this keeps
 * the whole list, with what each is sent, in one place a screen reader can read row by row. Hidden on screen.
 */
function ServicesTable({ items }: { items: Subprocessor[] }) {
  return (
    // The box is hidden, not the table: a table ignores the width sr-only sets and would widen the page.
    <div className="sr-only">
      <table>
        <caption>Providers and sub-processors this server sends data to</caption>
        <thead>
          <tr>
            <th scope="col">Service</th>
            <th scope="col">Kind</th>
            <th scope="col">What it is sent</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={serviceKey(item)}>
              <th scope="row">{item.name}</th>
              <td>{kindLabel(item.kind)}</td>
              <td>{item.receives}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Services({ items }: { items: Subprocessor[] }) {
  const [chosen, setChosen] = useState(serviceKey(items[0]));
  const current = items.find((item) => serviceKey(item) === chosen) ?? items[0];
  const index = items.indexOf(current);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = (index + step + items.length) % items.length;
    setChosen(serviceKey(items[next]));
    tabs.current[next]?.focus();
  }

  return (
    <section className={`${styles.panel} rise`} aria-label="Services" style={{ ["--rise-delay" as string]: "120ms" }}>
      <div className={styles.ptabh}>
        <div className={styles.ptabs} role="tablist" aria-label="Services" onKeyDown={onKey}>
          {items.map((item, position) => {
            const on = item === current;
            return (
              <button
                key={serviceKey(item)}
                ref={(node) => {
                  tabs.current[position] = node;
                }}
                type="button"
                role="tab"
                id={`svc-tab-${position}`}
                aria-selected={on}
                aria-controls="svc-panel"
                tabIndex={on ? 0 : -1}
                className={styles.ptab}
                data-on={on || undefined}
                onClick={() => setChosen(serviceKey(item))}
              >
                <span className={styles.lg} aria-hidden="true">
                  <ServiceGlyph kind={item.kind} />
                </span>
                {item.name}
                <em>{item.kind === "model_provider" ? `${kindLabel(item.kind)}, ${flowLabel(item)}` : kindLabel(item.kind)}</em>
              </button>
            );
          })}
        </div>
        {current.kind === "model_provider" && <Tag tone="accent">{flowLabel(current)}</Tag>}
      </div>
      <div id="svc-panel" role="tabpanel" aria-labelledby={`svc-tab-${index}`} className={styles.svcPanel}>
        {current.kind === "model_provider" ? <ProviderDetail key={chosen} item={current} /> : <PlainDetail item={current} />}
      </div>
    </section>
  );
}

function ProviderDetail({ item }: { item: Subprocessor }) {
  const [all, setAll] = useState(false);
  const tasks = pairTasks(item);
  const paired = tasks.every((task) => task.text !== null);
  const shown = all ? tasks : tasks.slice(0, SHOWN_TASKS);
  const { classes, rest } = splitReceives(item.receives);

  return (
    <div className={styles.pgrid}>
      <div className={`${styles.pcol} ${styles.tcol}`}>
        <span className={styles.ch}>PURPOSE</span>
        {!paired && <p className={styles.tx}>{item.purpose}</p>}
        <ul className={styles.tasks} data-all={all || undefined} id="task-list" tabIndex={all ? 0 : undefined} aria-label={`Tasks sent to ${item.name}`}>
          {shown.map((task) => (
            <li key={task.code} className={styles.task}>
              <code>{task.code}</code>
              {task.text && <span>{task.text}</span>}
            </li>
          ))}
        </ul>
        {tasks.length > SHOWN_TASKS && (
          <button type="button" className={styles.more} aria-controls="task-list" aria-expanded={all} onClick={() => setAll(!all)}>
            <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon} style={all ? { transform: "rotate(180deg)" } : undefined}>
              <path d="M6 9l6 6 6-6" />
            </svg>
            {all ? "Show fewer" : `Show all ${tasks.length} tasks (${tasks.length - SHOWN_TASKS} more)`}
          </button>
        )}
      </div>
      <div className={styles.pcol}>
        <span className={styles.ch}>DATA SENT</span>
        <ul className={styles.sent}>
          {classes.map((entry) => (
            <SentItem key={entry.sensitivity} glyph={<ClassGlyph sensitivity={entry.sensitivity} />}>
              <span>{entry.sentence}</span>
              <Tag tone={TONE[entry.sensitivity]}>{entry.tag}</Tag>
            </SentItem>
          ))}
          {classes.length === 0 && (
            <SentItem glyph={<ClassGlyph />}>
              <span>{item.receives}</span>
            </SentItem>
          )}
        </ul>
      </div>
      <div className={styles.pcol}>
        <span className={styles.ch}>PROVIDER TERMS</span>
        <div className={styles.terms}>
          <div className={styles.th}>
            <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
              <path d="M12 3.5l7 2.5v5.5c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
            {item.terms ? `As read on ${item.terms.read_on}` : "As stated in this server's configuration"}
          </div>
          <dl>
            {item.terms ? (
              <ProviderTerms terms={item.terms} note={item.retention_note ?? rest} provider={item.name} />
            ) : (
              <>
                <div>
                  <dt>Retention</dt>
                  <dd>{item.retention_note ?? (rest || "Not stated by this server.")}</dd>
                </div>
                <div>
                  <dt>Training, log retention, zero data retention</dt>
                  <dd>Not published item by item by this server. Read the provider&apos;s own terms.</dd>
                </div>
              </>
            )}
          </dl>
        </div>
      </div>
    </div>
  );
}

type Terms = NonNullable<Subprocessor["terms"]>;

const ZDR: Record<Terms["zero_data_retention"], (provider: string) => string> = {
  default: () => "On by default.",
  on_approval: (provider) => `Needs ${provider}'s approval.`,
  not_stated: () => "Not stated in the provider's terms.",
};

/** The provider's terms as the server's configuration states them, field by field (GET /v1/privacy/subprocessors terms). */
function ProviderTerms({ terms, note, provider }: { terms: Terms; note: string; provider: string }) {
  const days = terms.log_retention_days;
  return (
    <>
      <div>
        <dt>Training</dt>
        <dd>{terms.trains_on_data ? "API data may be used for training." : "API data is not used for training unless you agree to it."}</dd>
      </div>
      <div>
        <dt>Abuse-monitoring logs</dt>
        <dd>{days === null ? "Not one fixed period: read the provider's note below." : days === 0 ? "Not kept." : `Kept up to ${days} days by default.`}</dd>
        {days !== null && days > 0 && (
          <div className={styles.ret} role="img" aria-label={`Kept up to ${days} days by default`}>
            <span className={styles.bar30} aria-hidden="true">
              {Array.from({ length: Math.min(days, 30) }, (_, index) => (
                <i key={index} />
              ))}
            </span>
            <span>{days} days</span>
          </div>
        )}
      </div>
      <div>
        <dt>Zero data retention</dt>
        <dd>{ZDR[terms.zero_data_retention](provider)}</dd>
      </div>
      {note !== "" && (
        <details className={styles.provNote}>
          <summary>The provider&apos;s note, word for word</summary>
          <p>{note}</p>
        </details>
      )}
    </>
  );
}

/** An email host or a kind this page does not know: its purpose and what it is sent, as the API words them. */
function PlainDetail({ item }: { item: Subprocessor }) {
  return (
    <div className={`${styles.pgrid} ${styles.two}`}>
      <div className={styles.pcol}>
        <span className={styles.ch}>PURPOSE</span>
        <p className={styles.tx}>{item.purpose}</p>
      </div>
      <div className={styles.pcol}>
        <span className={styles.ch}>DATA SENT</span>
        <ul className={styles.sent}>
          <SentItem glyph={<ServiceGlyph kind={item.kind} plain />}>
            <span>{item.receives}</span>
          </SentItem>
        </ul>
      </div>
    </div>
  );
}

function SentItem({ glyph, children }: { glyph: ReactNode; children: ReactNode }) {
  return (
    <li className={styles.si}>
      {glyph}
      <div className={styles.grow}>{children}</div>
    </li>
  );
}

function ServiceGlyph({ kind, plain = false }: { kind: string; plain?: boolean }) {
  const cls = plain ? styles.icon : `${styles.icon} ${kind === "model_provider" ? styles.ndI : styles.ndM}`;
  if (kind === "model_provider") {
    return (
      <svg viewBox="0 0 24 24" className={cls} aria-hidden="true">
        <ellipse cx="12" cy="12" rx="3.6" ry="8" />
        <ellipse cx="12" cy="12" rx="3.6" ry="8" transform="rotate(60 12 12)" />
        <ellipse cx="12" cy="12" rx="3.6" ry="8" transform="rotate(120 12 12)" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={cls} aria-hidden="true">
      <rect x="3.5" y="6" width="17" height="12.5" rx="2.5" />
      <path d="M4 7l8 6 8-6" />
    </svg>
  );
}

function ClassGlyph({ sensitivity }: { sensitivity?: Sensitivity }) {
  const paths: Record<Sensitivity, ReactNode> = {
    synthetic: <path d="M4.5 5.5h15v10h-9l-4 3.5v-3.5h-2z" />,
    identified: (
      <>
        <path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V4.5a1 1 0 0 1 1-1z" />
        <path d="M14 3.5V8h4M9 12.5h6M9 16h6" />
      </>
    ),
    public: (
      <>
        <rect x="3.5" y="7.5" width="17" height="12" rx="2" />
        <path d="M9 7.5v-2A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5v2" />
      </>
    ),
    "de-identified": (
      <>
        <circle cx="12" cy="8.5" r="3.5" />
        <path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6" />
      </>
    ),
  };
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`${styles.icon} ${styles.siIcon}`}>
      {sensitivity ? paths[sensitivity] : <circle cx="12" cy="12" r="3" />}
    </svg>
  );
}
