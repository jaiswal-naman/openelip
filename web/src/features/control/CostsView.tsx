"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ShareBar } from "@/components/charts/ShareBar";
import { toneColor } from "@/components/charts/tones";
import { DataTable } from "@/components/ui/DataTable";
import { Panel } from "@/components/ui/Panel";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Tag } from "@/components/ui/Tag";
import { TitleBlock } from "@/components/ui/TitleBlock";
import { Count } from "@/components/ui/Viewer";
import { useMe } from "@/features/auth/queries";
import { useApi } from "@/lib/api/context";
import { isFailure } from "@/lib/api/errors";
import type { Costs } from "@/lib/api/types";
import { formatCount, formatLatency, formatMoney, formatMonth, formatPercent } from "@/lib/format";
import { useViewer } from "@/lib/viewer";
import { costSlices, latestMonth, modelsOf, modelTabs, sortByCost, totals } from "./costs";
import styles from "./costs.module.css";
import ftabs from "./ftabs.module.css";
import { costsQuery } from "./queries";
import { useUrlChoice } from "./urlChoice";

const SIGN_IN = `/sign-in?next=${encodeURIComponent("/control/costs")}`;
const ALL = "all";
const VIEWS = ["task", "month"] as const;
/** Rows the table shows before it scrolls inside its panel (the design's 282px box). */
const SCROLL_AFTER = 7;

/**
 * The signed-in person's own model cost (design 23-costs; GRD-05, PLT-04): the total with its calls, latency, tokens and
 * models; where the cost goes by task; and the ledger by task (or by month), filtered by model. Every figure is read from the
 * cost ledger and says so: it is measured operational data, not a quality result (invariant 8).
 */
export function CostsView() {
  const api = useApi();
  const router = useRouter();
  const me = useMe();
  const byMonth = useQuery(costsQuery(api, "month"));
  const byTask = useQuery(costsQuery(api, "task"));

  // A session that ended while the page was open: back to sign-in, and return here afterwards.
  const sessionEnded = isFailure(byMonth.error, "unauthenticated") || isFailure(byTask.error, "unauthenticated");
  useEffect(() => {
    if (sessionEnded) router.replace(SIGN_IN);
  }, [sessionEnded, router]);

  const failed = byMonth.error ?? byTask.error;
  const retry = () => {
    void byMonth.refetch();
    void byTask.refetch();
  };

  return (
    <>
      <TitleBlock eyebrow="Control · Cost ledger" title="My model cost" lines={<p>Measured operational data from the cost ledger.</p>} />

      {sessionEnded ? (
        <p role="status">Your session has ended. Taking you to sign in.</p>
      ) : failed ? (
        <ErrorState what="Could not load your model costs." error={failed} onRetry={retry} />
      ) : !byMonth.data || !byTask.data ? (
        <Loading />
      ) : byMonth.data.model_calls === 0 ? (
        <EmptyState>
          No model calls have been recorded for your account yet. A row appears here after the first one.{" "}
          <span className={styles.hint}>
            To record one now, the person who runs this server can run{" "}
            <code>python -m app.platform.llm ping --email {me.data?.email ?? "you@example.com"}</code>.
          </span>
        </EmptyState>
      ) : (
        <div className={styles.col}>
          <div className={styles.row2}>
            <TotalPanel byMonth={byMonth.data} byTask={byTask.data} />
            <WherePanel byTask={byTask.data} />
          </div>
          <LedgerPanel byMonth={byMonth.data} byTask={byTask.data} />
        </div>
      )}
    </>
  );
}

/** Skeletons in the shape of the page, not a blank screen, while the ledger loads. */
function Loading() {
  return (
    <div className={styles.col} aria-busy="true">
      <p role="status" className="sr-only">
        Loading your model costs.
      </p>
      <div className={styles.row2}>
        <div className={`${styles.skeleton} ${styles.total}`} />
        <div className={`${styles.skeleton} ${styles.where}`} />
      </div>
      <div className={styles.skeleton} style={{ height: 320 }} />
    </div>
  );
}

function TotalPanel({ byMonth, byTask }: { byMonth: Costs; byTask: Costs }) {
  const { locale } = useViewer();
  const sums = totals(byTask.rows);
  const month = latestMonth(byMonth);
  const monthName = month ? formatMonth(month.period, locale) : null;
  const tokens = sums.inputTokens + sums.outputTokens;
  const sub =
    month === null || monthName === null
      ? undefined
      : month.months === 1
        ? `${monthName} is the only month so far${month.share === null ? "" : `: ${formatPercent(month.share, locale)} of the total`}`
        : `${monthName} is ${month.share === null ? "the latest" : `${formatPercent(month.share, locale)} of the total`}, across ${month.months} months`;
  const [currency, amount] = splitMoney(formatMoney(byMonth.total_usd, locale));
  return (
    <Panel title="Total, all recorded calls" sub={sub} aside={monthName && <Tag tone="accent">{monthName}</Tag>} className={styles.total} delay={60}>
      <p className={styles.hero}>
        <b>
          {currency && <small>{currency}</small>}
          {amount}
        </b>
        <span>
          <Count value={byMonth.model_calls} /> model {byMonth.model_calls === 1 ? "call" : "calls"}
        </span>
      </p>
      <dl className={styles.mgrid}>
        <div className={styles.mg}>
          <dt>Calls</dt>
          <dd>
            <Count value={byMonth.model_calls} />
          </dd>
        </div>
        <div className={styles.mg}>
          <dt>Average latency</dt>
          <dd>{sums.avgLatencyMs === null ? "Unknown" : formatLatency(sums.avgLatencyMs, locale)}</dd>
        </div>
        <div className={styles.mg}>
          <dt>Cost</dt>
          <dd>{formatMoney(byMonth.total_usd, locale)}</dd>
        </div>
      </dl>
      <div className={styles.tok}>
        <p className={styles.tokRow}>
          <span>
            Tokens in <b>{formatCount(sums.inputTokens, locale)}</b>
          </span>
          <span>
            out <b>{formatCount(sums.outputTokens, locale)}</b>
          </span>
        </p>
        {tokens > 0 && (
          <ShareBar
            label="Tokens"
            height={10}
            parts={[
              { label: "in", value: sums.inputTokens, tone: "accent" },
              { label: "out", value: sums.outputTokens, tone: "grey" },
            ]}
          />
        )}
      </div>
      <ul className={styles.mchips} aria-label="Models used">
        {modelsOf(byTask.rows).map((model) => (
          <li key={model}>
            <Tag>{model}</Tag>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** "USD 0.30" → ["USD", "0.30"], for the large figure with its small currency code. Any other shape stays whole. */
function splitMoney(text: string): [string | null, string] {
  const match = /^([A-Z]{3})\s(.+)$/u.exec(text.replace(/ /gu, " "));
  return match ? [match[1], match[2]] : [null, text];
}

function WherePanel({ byTask }: { byTask: Costs }) {
  const { locale } = useViewer();
  const slices = costSlices(byTask.rows, byTask.total_usd);
  return (
    <Panel title="Where the cost goes" sub="Share of total cost, by task" className={styles.where} delay={120}>
      {slices.length === 0 ? (
        <p className="muted">No cost has been recorded yet, so there is no share to show. The calls are counted in the table below.</p>
      ) : (
        <>
          <ShareBar
            label="Share of cost"
            height={18}
            parts={slices.map((slice) => ({ label: slice.label, value: slice.cost, tone: slice.tone }))}
          />
          <ul className={styles.lgnd}>
            {slices.map((slice) => (
              <li key={slice.label}>
                <i style={{ background: toneColor(slice.tone) }} aria-hidden="true" />
                {slice.rest === undefined ? <code>{slice.label}</code> : <span>{slice.label}</span>}
                {slice.rest === undefined ? (
                  <>
                    <b>{formatPercent(slice.share, locale)}</b>
                    <em>{formatMoney(slice.cost, locale)}</em>
                  </>
                ) : (
                  <b className={styles.restNote}>{formatPercent(slice.largestRest ?? 0, locale)} or less each</b>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

function LedgerPanel({ byMonth, byTask }: { byMonth: Costs; byTask: Costs }) {
  const { locale } = useViewer();
  const [view, setView] = useUrlChoice("by", VIEWS, "task");
  const costs = view === "month" ? byMonth : byTask;
  const tabs = modelTabs(costs.rows);
  const [model, setModel] = useUrlChoice(
    "model",
    [ALL, ...tabs.map((tab) => tab.model)],
    ALL,
  );
  const rows = (view === "month" ? [...costs.rows].sort((a, b) => (b.period ?? "").localeCompare(a.period ?? "")) : sortByCost(costs.rows)).filter(
    (row) => model === ALL || row.models.includes(model),
  );
  const total = Number(costs.total_usd);
  const calls = rows.reduce((sum, row) => sum + row.calls, 0);
  const noun = view === "month" ? ["month", "months"] : ["task", "tasks"];
  const counted =
    model === ALL ? `${costs.rows.length} ${noun[costs.rows.length === 1 ? 0 : 1]}` : `${rows.length} of ${costs.rows.length} ${noun[1]}`;
  const title = view === "month" ? "By month" : "By task";

  return (
    <Panel
      title={title}
      sub={`${counted} · ${formatCount(calls, locale)} ${calls === 1 ? "call" : "calls"}${rows.length > SCROLL_AFTER ? " · scroll for more" : ""}`}
      delay={180}
      className={styles.ledger}
      aside={
        <div className={styles.controls}>
          <div className={ftabs.tabs} role="group" aria-label="Group the ledger">
            {VIEWS.map((one) => (
              <button key={one} type="button" className={ftabs.tab} aria-pressed={view === one} onClick={() => setView(one)}>
                {one === "task" ? "By task" : "By month"}
              </button>
            ))}
          </div>
          <div className={ftabs.tabs} role="group" aria-label="Filter rows by model">
            <button type="button" className={ftabs.tab} aria-pressed={model === ALL} onClick={() => setModel(ALL)}>
              All models<em>{costs.rows.length}</em>
            </button>
            {tabs.map((tab) => (
              <button
                key={tab.model}
                type="button"
                className={ftabs.tab}
                aria-pressed={model === tab.model}
               
                title={tab.model}
                onClick={() => setModel(tab.model)}
              >
                {tab.label}
                <em>{tab.rows}</em>
              </button>
            ))}
          </div>
        </div>
      }
    >
      <DataTable label={`Cost ${title.toLowerCase()} table, scrolls`} maxHeight={rows.length > SCROLL_AFTER ? 282 : undefined}>
        <caption className="sr-only">Model cost {title.toLowerCase()}, from the cost ledger</caption>
        <thead>
          <tr>
            <th scope="col">{view === "month" ? "Month" : "Task"}</th>
            <th scope="col">Models</th>
            <th scope="col" className={styles.num}>
              Calls
            </th>
            <th scope="col" className={styles.num}>
              Avg latency
            </th>
            <th scope="col" className={styles.num}>
              Tokens in / out
            </th>
            <th scope="col" className={styles.num}>
              Cost
            </th>
            <th scope="col">Share of total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            // With no cost at all there is nothing to take a share of, so no bar and no percentage. Shares stay of the whole
            // total when a model filter is on: the rows are filtered, the total is not re-cut by model.
            const share = total > 0 ? Number(row.cost_usd) / total : null;
            const key = view === "month" ? (row.period ? formatMonth(row.period, locale) : "Unknown") : (row.task ?? "Unknown");
            return (
              <tr key={row.period ?? row.task ?? "unknown"}>
                <th scope="row" className={styles.task}>
                  {key}
                </th>
                <td className={styles.mods}>
                  {row.models.map((one) => (
                    <span key={one}>{one}</span>
                  ))}
                </td>
                <td className={styles.num}>
                  <Count value={row.calls} />
                </td>
                <td className={styles.num}>{formatLatency(row.avg_latency_ms, locale)}</td>
                <td className={styles.num}>
                  <Count value={row.input_tokens} /> / <Count value={row.output_tokens} />
                </td>
                <td className={`${styles.num} ${styles.money}`}>{formatMoney(row.cost_usd, locale)}</td>
                <td>
                  {share === null ? (
                    <span className="muted">No cost recorded</span>
                  ) : (
                    <span className={styles.shr}>
                      <span className={styles.track} aria-hidden="true">
                        <i style={{ width: share < 0.005 ? 0 : `${Math.min(100, share * 100)}%` }} />
                      </span>
                      <b data-small={share < 0.005 || undefined}>{formatPercent(share, locale)}</b>
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </DataTable>
      <p className={styles.legend}>
        Every number comes from the cost ledger. Replay any run in the <Link href="/control/recorder">flight recorder</Link>.
      </p>
    </Panel>
  );
}
